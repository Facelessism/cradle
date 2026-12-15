"use strict";

const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { performance } = require("node:perf_hooks");

const ROOT = path.resolve(__dirname, "..");
const REGISTRY = path.join(ROOT, "data", "projects.json");

function isWithin(parent, target) {
  const relative = path.relative(parent, target);
  return relative === "" ||
    (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function discoverRegisteredProjects() {
  const registry = JSON.parse(fs.readFileSync(REGISTRY, "utf8"));

  return registry
    .filter(entry => entry && entry.path && entry.title)
    .map(entry => {
      const projectPath = path.resolve(ROOT, entry.path);

      if (!isWithin(ROOT, projectPath)) {
        throw new Error(`Project path escapes repository: ${entry.path}`);
      }

      return {
        name: entry.title,
        category: entry.category,
        relPath: entry.path,
        absPath: projectPath
      };
    });
}

function inspectProject(project) {
  const errors = [];
  const warnings = [];
  const entryFile = path.join(project.absPath, "index.html");

  if (!fs.existsSync(entryFile)) {
    errors.push({
      type: "missing-entry",
      message: "Required index.html file is missing"
    });

    return {
      name: project.name,
      category: project.category,
      path: project.relPath,
      status: "unhealthy",
      checks: {
        entryFile: false,
        localResources: false,
        resourcesChecked: 0
      },
      errors,
      warnings,
      metrics: {
        loadTimeMs: null,
        domContentLoadedMs: null,
        loadEventMs: null
      },
      runtime: {
        status: "not-run",
        errors: [],
        warnings: [],
        failedRequests: []
      }
    };
  }

  const html = fs.readFileSync(entryFile, "utf8");
  const resourcePattern = /(?:src|href|poster)\s*=\s*["']([^"'#]+)["']/gi;
  const resources = [];
  let match;

  while ((match = resourcePattern.exec(html)) !== null) {
    const resource = match[1].trim();

    if (
      !resource ||
      /^(https?:|\/\/|data:|blob:|mailto:|tel:|javascript:)/i.test(resource)
    ) {
      continue;
    }

    const cleanResource = resource.split(/[?#]/)[0];
    if (!cleanResource) continue;

    let resolved;

    try {
      const decoded = decodeURIComponent(cleanResource);

      resolved = path.resolve(
        decoded.startsWith("/")
          ? ROOT
          : project.absPath,
        decoded.replace(/^[/\\]+/, "").replace(/\//g, path.sep)
      );
    } catch {
      warnings.push({
        type: "invalid-resource",
        resource
      });
      continue;
    }

    // Permit project-local files and shared files inside the repository.
    if (
      !isWithin(project.absPath, resolved) &&
      !isWithin(ROOT, resolved)
    ) {
      warnings.push({
        type: "external-path",
        resource
      });
      continue;
    }

    resources.push(resource);

    if (!fs.existsSync(resolved)) {
      errors.push({
        type: "missing-resource",
        resource,
        message: `Local resource not found: ${resource}`
      });
    }
  }

  return {
    name: project.name,
    category: project.category,
    path: project.relPath,
    status: errors.length ? "unhealthy" : "healthy",
    checks: {
      entryFile: true,
      localResources: !errors.length,
      resourcesChecked: resources.length
    },
    errors,
    warnings,
    metrics: {
      loadTimeMs: null,
      domContentLoadedMs: null,
      loadEventMs: null
    },
    runtime: {
      status: "pending",
      errors: [],
      warnings: [],
      failedRequests: []
    }
  };
}

function createStaticServer() {
  return http.createServer((req, res) => {
    let pathname;

    try {
      pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname
      );
    } catch {
      res.writeHead(400).end("Bad request");
      return;
    }

    const target = path.resolve(ROOT, "." + pathname);

    if (!isWithin(ROOT, target)) {
      res.writeHead(403).end("Forbidden");
      return;
    }

    if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
      res.writeHead(404).end("Not found");
      return;
    }

    const extensions = {
      ".html": "text/html",
      ".js": "text/javascript",
      ".mjs": "text/javascript",
      ".css": "text/css",
      ".json": "application/json",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".gif": "image/gif",
      ".webp": "image/webp",
      ".ico": "image/x-icon",
      ".woff": "font/woff",
      ".woff2": "font/woff2",
      ".ttf": "font/ttf",
      ".mp3": "audio/mpeg",
      ".mp4": "video/mp4"
    };

    res.setHeader(
      "Content-Type",
      extensions[path.extname(target).toLowerCase()] ||
        "application/octet-stream"
    );

    fs.createReadStream(target).pipe(res);
  });
}

function classifyProject(result, runtimeEnabled) {
  const staticFailure = result.errors.length > 0;

  if (staticFailure) {
    result.status = "unhealthy";
    return result.status;
  }

  if (!runtimeEnabled) {
    result.status = "healthy";
    return result.status;
  }

  if (
    result.runtime.status !== "completed" &&
    result.runtime.status !== "skipped"
  ) {
    result.status = "unknown";
    return result.status;
  }

  if (
    result.runtime.errors.length ||
    result.runtime.failedRequests.some(request => request.local)
  ) {
    result.status = "unhealthy";
  } else {
    result.status = "healthy";
  }

  return result.status;
}

async function monitorRuntime(projects, results) {
  let chromium;

  try {
    ({ chromium } = require("playwright"));
  } catch {
    for (const result of results) {
      result.runtime.status = "unavailable";
      result.warnings.push({
        type: "browser-unavailable",
        message: "Playwright is not installed"
      });
      classifyProject(result, true);
    }
    return;
  }

  let browser;

  try {
    const launchOptions = { headless: true };

    if (process.env.CHROME_PATH) {
      launchOptions.executablePath = process.env.CHROME_PATH;
    }

    browser = await chromium.launch(launchOptions);
  } catch (error) {
    for (const result of results) {
      result.runtime.status = "unavailable";
      result.warnings.push({
        type: "browser-launch-failed",
        message: error.message
      });
      classifyProject(result, true);
    }
    return;
  }

  const server = createStaticServer();

  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));

  const port = server.address().port;

  try {
    for (let i = 0; i < projects.length; i++) {
      const result = results[i];
      const project = projects[i];

      if (!result.checks.entryFile) {
        result.runtime.status = "skipped";
        classifyProject(result, true);
        continue;
      }

      const page = await browser.newPage();
      const runtimeErrors = [];
      const runtimeWarnings = [];
      const failedRequests = [];

      function isLocalUrl(url) {
        try {
          return new URL(url).hostname === "127.0.0.1";
        } catch {
          return false;
        }
      }

      page.on("pageerror", error => {
        runtimeErrors.push({
          type: "uncaught-exception",
          message: error.message
        });
      });

      // Console errors are retained as diagnostics, but are not
      // automatically treated as fatal JavaScript exceptions.
      page.on("console", message => {
        if (message.type() === "error") {
          runtimeWarnings.push({
            type: "console-error",
            message: message.text()
          });
        }
      });

      page.on("requestfailed", request => {
        const local = isLocalUrl(request.url());

        const item = {
          url: request.url(),
          error: request.failure()?.errorText || "Request failed",
          local
        };

        failedRequests.push(item);

        if (!local) {
          runtimeWarnings.push({
            type: "external-request-failed",
            message: item.error,
            url: item.url
          });
        }
      });

      page.on("response", response => {
        if (response.status() < 400) return;

        const url = response.url();
        const local = isLocalUrl(url);

        const item = {
          url,
          status: response.status(),
          error: `HTTP ${response.status()}`,
          local
        };

        if (local) {
          failedRequests.push(item);
        } else {
          runtimeWarnings.push({
            type: "external-http-error",
            message: item.error,
            url
          });
        }
      });

      const started = performance.now();

      try {
        const projectUrl = new URL(
          project.relPath + "index.html",
          `http://127.0.0.1:${port}/`
        ).toString();

        await page.goto(projectUrl, {
          waitUntil: "load",
          timeout: 15000
        });

        result.metrics.loadTimeMs = Math.round(
          performance.now() - started
        );

        const browserMetrics = await page.evaluate(() => {
          const entry = performance.getEntriesByType("navigation")[0];

          return {
            domContentLoadedMs: entry
              ? Math.round(entry.domContentLoadedEventEnd)
              : null,
            loadEventMs: entry
              ? Math.round(entry.loadEventEnd)
              : null
          };
        });

        Object.assign(result.metrics, browserMetrics);
      } catch (error) {
        runtimeErrors.push({
          type: "navigation-error",
          message: error.message
        });
      }

      result.runtime = {
        status: "completed",
        errors: runtimeErrors,
        warnings: runtimeWarnings,
        failedRequests
      };

      classifyProject(result, true);

      await page.close();
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
    await browser.close();
  }
}

function writeReports(report, output) {
  fs.mkdirSync(path.dirname(output), { recursive: true });

  fs.writeFileSync(
    output,
    JSON.stringify(report, null, 2) + "\n"
  );

  const projectDirectory = path.join(
    path.dirname(output),
    "projects"
  );

  fs.mkdirSync(projectDirectory, { recursive: true });

  for (const project of report.projects) {
    const slug = project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "unnamed-project";

    const projectReport = {
      generatedAt: report.generatedAt,
      summary: {
        name: project.name,
        status: project.status
      },
      project
    };

    fs.writeFileSync(
      path.join(projectDirectory, `${slug}.json`),
      JSON.stringify(projectReport, null, 2) + "\n"
    );
  }
}

async function runDiagnostics(options = {}) {
  const runtimeEnabled = options.runtime !== false;
  const projects = discoverRegisteredProjects();
  const results = projects.map(inspectProject);

  if (runtimeEnabled) {
    await monitorRuntime(projects, results);
  } else {
    for (const result of results) {
      result.runtime.status = "skipped";
      classifyProject(result, false);
    }
  }

  const healthy = results.filter(
    result => result.status === "healthy"
  ).length;

  const unhealthy = results.filter(
    result => result.status === "unhealthy"
  ).length;

  const unknown = results.filter(
    result => result.status === "unknown"
  ).length;

  const report = {
    generatedAt: new Date().toISOString(),
    mode: runtimeEnabled ? "runtime" : "static",
    summary: {
      total: results.length,
      healthy,
      unhealthy,
      unknown,
      healthPercentage: results.length
        ? Math.round((healthy / results.length) * 100)
        : 100
    },
    projects: results
  };

  const output = path.resolve(
    ROOT,
    options.output || "reports/runtime-health.json"
  );

  writeReports(report, output);

  console.log("\n=== CRADLE RUNTIME HEALTH ===");
  console.log(`Mode: ${report.mode}`);
  console.log(`Total projects: ${report.summary.total}`);
  console.log(`Healthy: ${healthy}`);
  console.log(`Unhealthy: ${unhealthy}`);
  console.log(`Unknown: ${unknown}`);
  console.log(`Health: ${report.summary.healthPercentage}%`);
  console.log(`Aggregate report: ${output}`);
  console.log(
    `Project reports: ${path.join(path.dirname(output), "projects")}`
  );

  return report;
}

if (require.main === module) {
  runDiagnostics({
    runtime: !process.argv.includes("--static")
  }).catch(error => {
    console.error("Health monitoring failed:", error);
    process.exitCode = 1;
  });
}

module.exports = {
  discoverRegisteredProjects,
  inspectProject,
  classifyProject,
  runDiagnostics
};

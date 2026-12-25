"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.resolve(__dirname, "..");
const REGISTRY = path.join(ROOT, "data", "projects.json");
const OUTPUT = path.join(ROOT, "reports", "accessibility");

function discoverProjects() {
  const entries = JSON.parse(fs.readFileSync(REGISTRY, "utf8"));

  return entries
    .filter(p => p && p.title && p.path)
    .map(p => {
      const absPath = path.resolve(ROOT, p.path);
      const relative = path.relative(ROOT, absPath);

      if (relative.startsWith("..") || path.isAbsolute(relative)) {
        throw new Error(`Invalid project path: ${p.path}`);
      }

      return {
        name: p.title,
        category: p.category || "uncategorized",
        path: p.path,
        absPath,
      };
    });
}

function normalizeViolation(violation) {
  return {
    id: violation.id,
    impact: violation.impact || "unknown",
    description: violation.description,
    help: violation.help,
    helpUrl: violation.helpUrl,
    tags: violation.tags || [],
    affectedElements: violation.nodes.map(node => ({
      target: node.target,
      html: node.html,
      failureSummary: node.failureSummary,
      impact: node.impact,
    })),
  };
}

function buildReport(results) {
  const summary = {
    total: results.length,
    passed: results.filter(p => p.status === "passed").length,
    failed: results.filter(p => p.status === "failed").length,
    errors: results.filter(p => p.status === "error").length,
    violations: results.reduce((sum, p) => sum + p.violations.length, 0),
  };

  return {
    tool: "Cradle Accessibility Regression Auditor",
    version: 1,
    generatedAt: new Date().toISOString(),
    standard: [
      "WCAG 2.0 A",
      "WCAG 2.0 AA",
      "WCAG 2.1 A",
      "WCAG 2.1 AA",
      "WCAG 2.2 A",
      "WCAG 2.2 AA",
    ],
    summary,
    projects: results,
  };
}

function writeReports(report, output = OUTPUT) {
  fs.mkdirSync(output, { recursive: true });

  const reportPath = path.join(output, "accessibility-report.json");

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");

  for (const project of report.projects) {
    const safeName = project.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    fs.writeFileSync(
      path.join(output, `${safeName}.json`),
      JSON.stringify(project, null, 2) + "\n"
    );
  }

  return reportPath;
}

function parseArgs(args) {
  const options = {
    project: null,
    baseUrl: process.env.A11Y_BASE_URL || null,
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--project") options.project = args[++i];
    else if (args[i] === "--base-url") options.baseUrl = args[++i];
  }

  return options;
}

async function auditProject(browser, project, axeSource, baseUrl) {
  const entry = path.join(project.absPath, "index.html");

  if (!fs.existsSync(entry)) {
    return {
      name: project.name,
      category: project.category,
      path: project.path,
      status: "error",
      error: "Project index.html does not exist",
      violations: [],
    };
  }

  const page = await browser.newPage();
  const pageErrors = [];

  page.on("pageerror", error => pageErrors.push(error.message));

  try {
    const url = baseUrl
      ? new URL(project.path, baseUrl.endsWith("/") ? baseUrl : baseUrl + "/")
          .href
      : pathToFileURL(entry).href;

    await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    await page.addScriptTag({ content: axeSource });

    const results = await page.evaluate(async () => {
      return await axe.run(document, {
        runOnly: {
          type: "tag",
          values: [
            "wcag2a",
            "wcag2aa",
            "wcag21a",
            "wcag21aa",
            "wcag22a",
            "wcag22aa",
          ],
        },
      });
    });

    const violations = results.violations.map(normalizeViolation);

    return {
      name: project.name,
      category: project.category,
      path: project.path,
      url,
      status: violations.length ? "failed" : "passed",
      metrics: {
        violations: violations.length,
        passes: results.passes.length,
        incomplete: results.incomplete.length,
        inapplicable: results.inapplicable.length,
        pageErrors: pageErrors.length,
      },
      pageErrors,
      violations,
    };
  } catch (error) {
    return {
      name: project.name,
      category: project.category,
      path: project.path,
      status: "error",
      error: error.message,
      pageErrors,
      violations: [],
    };
  } finally {
    await page.close();
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  let projects = discoverProjects();

  if (options.project) {
    projects = projects.filter(
      p => p.name.toLowerCase() === options.project.toLowerCase()
    );

    if (!projects.length) {
      throw new Error(`Project not found: ${options.project}`);
    }
  }

  const { chromium } = require("playwright");
  const axeSource = fs.readFileSync(
    require.resolve("axe-core/axe.min.js"),
    "utf8"
  );

  const browser = await chromium.launch({ headless: true });

  try {
    const results = [];

    for (const project of projects) {
      console.log(`Auditing: ${project.name}`);

      results.push(
        await auditProject(browser, project, axeSource, options.baseUrl)
      );
    }

    const report = buildReport(results);
    const reportPath = writeReports(report);

    console.log("\n=== ACCESSIBILITY AUDIT ===");
    console.log(JSON.stringify(report.summary, null, 2));
    console.log(`Report: ${reportPath}`);

    if (report.summary.failed || report.summary.errors) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

module.exports = {
  discoverProjects,
  normalizeViolation,
  buildReport,
  writeReports,
  parseArgs,
  auditProject,
};

if (require.main === module) {
  main().catch(error => {
    console.error("Accessibility audit failed:", error.message);
    process.exitCode = 1;
  });
}

"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { discoverProjects } = require("./project-discovery");

const ROOT = path.resolve(__dirname, "..");
const MAX_SIZE = 500 * 1024;
const TEXT = new Set([".html", ".htm", ".js", ".mjs", ".css", ".json", ".svg"]);
const ASSETS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".svg",
  ".ico",
  ".mp3",
  ".mp4",
  ".wav",
  ".webm",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
]);

function hashFile(file) {
  return crypto
    .createHash("sha256")
    .update(fs.readFileSync(file))
    .digest("hex");
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  let result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) result.push(...walk(full));
    else if (entry.isFile()) result.push(full);
  }
  return result.sort();
}

function extractReferences(text) {
  const refs = [];
  const patterns = [
    /(?:src|href|poster)\s*=\s*["']([^"'#]+)["']/gi,
    /url\(\s*["']?([^"')]+)["']?\s*\)/gi,
    /(?:import|export)\s+(?:[^"'`]*?\s+from\s+)?["']([^"']+)["']/gi,
    /(?:import|require)\s*\(\s*["']([^"']+)["']\s*\)/gi,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const ref = match[1].trim().split(/[?#]/)[0];
      if (
        ref &&
        !/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(ref) &&
        !ref.startsWith("data:")
      )
        refs.push(ref);
    }
  }
  return [...new Set(refs)];
}

function resolveReference(projectDir, source, reference) {
  const ref = decodeURIComponent(reference).replace(/\\/g, "/");
  const candidates = ref.startsWith("/")
    ? [path.resolve(projectDir, "." + ref)]
    : [path.resolve(path.dirname(source), ref), path.resolve(projectDir, ref)];

  for (const candidate of candidates) {
    const relative = path.relative(projectDir, candidate);
    if (relative.startsWith("..") || path.isAbsolute(relative)) continue;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile())
      return candidate;
  }
  return null;
}

function scanProject(project, options = {}) {
  const dir = typeof project === "string" ? project : project.absPath;
  const repoRoot = options.repoRoot || ROOT;
  const maxSizeBytes = options.maxSizeBytes ?? MAX_SIZE;
  const files = walk(dir);
  const inventory = files.map(file => ({
    path: path.relative(dir, file).split(path.sep).join("/"),
    sizeBytes: fs.statSync(file).size,
    sha256: hashFile(file),
  }));

  const groups = new Map();
  for (const item of inventory) {
    if (!groups.has(item.sha256)) groups.set(item.sha256, []);
    groups.get(item.sha256).push(item.path);
  }

  const duplicates = [...groups]
    .filter(([, paths]) => paths.length > 1)
    .map(([sha256, files]) => ({ sha256, files }));
  const oversized = inventory
    .filter(
      item =>
        ASSETS.has(path.extname(item.path).toLowerCase()) &&
        item.sizeBytes > maxSizeBytes
    )
    .map(({ path, sizeBytes }) => ({ path, sizeBytes }));
  const missingReferences = [];

  for (const source of files) {
    if (!TEXT.has(path.extname(source).toLowerCase())) continue;
    for (const reference of extractReferences(
      fs.readFileSync(source, "utf8")
    )) {
      let resolved = null;
      try {
        resolved = resolveReference(dir, source, reference);
      } catch {}
      if (!resolved) {
        missingReferences.push({
          source: path.relative(dir, source).split(path.sep).join("/"),
          reference,
        });
      }
    }
  }

  return {
    project: path.relative(repoRoot, dir).split(path.sep).join("/"),
    fileCount: inventory.length,
    totalSizeBytes: inventory.reduce((sum, item) => sum + item.sizeBytes, 0),
    inventory,
    duplicates,
    oversized,
    missingReferences,
  };
}

function scanProjects(options = {}) {
  const repoRoot = options.repoRoot || ROOT;
  const projectsDir = options.projectsDir || path.join(repoRoot, "projects");
  const projects = discoverProjects(projectsDir, repoRoot).map(project =>
    scanProject(project, { ...options, repoRoot })
  );

  const hashes = new Map();
  for (const project of projects) {
    for (const file of project.inventory) {
      if (!hashes.has(file.sha256)) hashes.set(file.sha256, []);
      hashes.get(file.sha256).push(`${project.project}${file.path}`);
    }
  }

  const crossProjectDuplicates = [...hashes]
    .filter(([, files]) => files.length > 1)
    .map(([sha256, files]) => ({ sha256, files }));

  return {
    format: "cradle-asset-inventory",
    version: 1,
    generatedAt: new Date().toISOString(),
    algorithm: "sha256",
    maxSizeBytes: options.maxSizeBytes ?? MAX_SIZE,
    projectCount: projects.length,
    summary: {
      files: projects.reduce((n, p) => n + p.fileCount, 0),
      duplicates: crossProjectDuplicates.length,
      oversized: projects.reduce((n, p) => n + p.oversized.length, 0),
      missingReferences: projects.reduce(
        (n, p) => n + p.missingReferences.length,
        0
      ),
    },
    projects,
    crossProjectDuplicates,
  };
}

function verifyInventory(report, repoRoot = ROOT) {
  const results = [];
  for (const project of report.projects || []) {
    for (const file of project.inventory || []) {
      const full = path.resolve(repoRoot, project.project, file.path);
      const relative = path.relative(repoRoot, full);
      if (
        relative === ".." ||
        relative.startsWith(".." + path.sep) ||
        path.isAbsolute(relative)
      ) {
        results.push({
          path: file.path,
          valid: false,
          error: "Path escapes repository",
        });
        continue;
      }
      try {
        const actual = hashFile(full);
        results.push({
          path: `${project.project}/${file.path}`,
          valid: actual === file.sha256,
          expected: file.sha256,
          actual,
        });
      } catch (error) {
        results.push({
          path: `${project.project}/${file.path}`,
          valid: false,
          error: error.message,
        });
      }
    }
  }
  return {
    total: results.length,
    valid: results.filter(x => x.valid).length,
    invalid: results.filter(x => !x.valid).length,
    results,
  };
}

function main(args = process.argv.slice(2)) {
  const verifyIndex = args.indexOf("--verify");

  if (verifyIndex !== -1) {
    const reportPath = args[verifyIndex + 1];
    if (!reportPath || reportPath.startsWith("--")) {
      console.error(
        "Usage: node scripts/asset-pipeline.js --verify <report.json>"
      );
      return 1;
    }

    try {
      const baseline = JSON.parse(
        fs.readFileSync(path.resolve(reportPath), "utf8")
      );
      const result = verifyInventory(baseline);
      console.log(
        `Verified ${result.valid}/${result.total}; invalid: ${result.invalid}`
      );
      if (result.invalid)
        console.log(
          JSON.stringify(
            result.results.filter(x => !x.valid),
            null,
            2
          )
        );
      return result.invalid ? 1 : 0;
    } catch (error) {
      console.error(`Verification failed: ${error.message}`);
      return 1;
    }
  }

  const report = scanProjects();
  const index = args.indexOf("--output");

  if (index !== -1) {
    if (!args[index + 1]) {
      console.error("Specify a file after --output.");
      return 1;
    }
    const output = path.resolve(args[index + 1]);
    if (!fs.existsSync(path.dirname(output)))
      fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
    console.log(`Report written: ${output}`);
  } else {
    console.log(JSON.stringify(report, null, 2));
  }

  return 0;
}

if (require.main === module) process.exitCode = main();
module.exports = {
  hashFile,
  walk,
  extractReferences,
  resolveReference,
  scanProject,
  scanProjects,
  verifyInventory,
};

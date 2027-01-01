const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const PROJECTS_DIR = path.join(REPO_ROOT, "projects");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode", "tests"]);

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function discoverJsFiles(rootDir = PROJECTS_DIR) {
  const results = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".js")) {
        results.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return results.sort();
}

function stripComments(code) {
  return String(code || "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
}

function validateTimerCleanupContent(code, filePath = "script.js") {
  const issues = [];
  const cleaned = stripComments(code);

  const hasPagehideCleanup =
    /addEventListener\(\s*["'](?:pagehide|beforeunload|unload)["']/.test(cleaned);

  if (/\bsetInterval\s*\(/.test(cleaned)) {
    const hasClearInterval = /\bclearInterval\s*\(/.test(cleaned);
    if (!hasClearInterval && !hasPagehideCleanup) {
      issues.push({
        file: filePath,
        rule: "missing-interval-cleanup",
        message: "Uses setInterval() without clearInterval() or pagehide cleanup.",
      });
    }
  }

  if (/\brequestAnimationFrame\s*\(/.test(cleaned)) {
    const hasCancelRaf = /\bcancelAnimationFrame\s*\(/.test(cleaned);
    if (!hasCancelRaf && !hasPagehideCleanup) {
      issues.push({
        file: filePath,
        rule: "missing-raf-cleanup",
        message:
          "Uses requestAnimationFrame() without cancelAnimationFrame() or pagehide cleanup.",
      });
    }
  }

  return issues;
}

function validateTimerCleanup({
  rootDir = PROJECTS_DIR,
  repoRoot = REPO_ROOT,
} = {}) {
  const files = discoverJsFiles(rootDir);
  const allIssues = [];

  for (const absPath of files) {
    const relPath = toPosixPath(path.relative(repoRoot, absPath));
    const content = fs.readFileSync(absPath, "utf8");
    allIssues.push(...validateTimerCleanupContent(content, relPath));
  }

  return {
    checkedFiles: files.length,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, issues } = validateTimerCleanup();

  console.log(`Analyzed ${checkedFiles} JS file(s) for timer and animation cleanup.`);

  if (issues.length === 0) {
    console.log("✅ All setInterval and requestAnimationFrame loops have cleanup handlers.");
    return 0;
  }

  console.error(`Found ${issues.length} timer/animation cleanup issue(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.file}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  discoverJsFiles,
  stripComments,
  validateTimerCleanupContent,
  validateTimerCleanup,
  main,
};

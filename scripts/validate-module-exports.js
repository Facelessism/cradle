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

function validateModuleExportsContent(code, filePath = "engine.js") {
  const issues = [];
  const cleaned = stripComments(code);

  if (!/\bmodule\.exports\b/.test(cleaned)) {
    return issues;
  }

  const hasGuard =
    /typeof\s+module\s*!==?\s*["']undefined["']|typeof\s+module\s*===?\s*["']object["']/.test(
      cleaned
    );

  if (!hasGuard) {
    issues.push({
      file: filePath,
      rule: "unguarded-module-exports",
      message:
        'Uses module.exports without a `typeof module !== "undefined"` guard, which throws ReferenceError in browsers.',
    });
  }

  return issues;
}

function validateModuleExports({
  rootDir = PROJECTS_DIR,
  repoRoot = REPO_ROOT,
} = {}) {
  const files = discoverJsFiles(rootDir);
  const allIssues = [];

  for (const absPath of files) {
    const relPath = toPosixPath(path.relative(repoRoot, absPath));
    const content = fs.readFileSync(absPath, "utf8");
    allIssues.push(...validateModuleExportsContent(content, relPath));
  }

  return {
    checkedFiles: files.length,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, issues } = validateModuleExports();

  console.log(`Checked ${checkedFiles} JS file(s) for dual-environment module.exports guards.`);

  if (issues.length === 0) {
    console.log("✅ All module.exports usages are safely guarded for browser execution.");
    return 0;
  }

  console.error(`Found ${issues.length} unguarded module.exports issue(s):`);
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
  validateModuleExportsContent,
  validateModuleExports,
  main,
};

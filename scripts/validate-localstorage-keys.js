const fs = require("fs");
const path = require("path");
const { discoverProjects } = require("./project-discovery");

const REPO_ROOT = path.resolve(__dirname, "..");
const PROJECTS_DIR = path.join(REPO_ROOT, "projects");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode"]);
const ALLOWED_SHARED_KEYS = new Set(["theme"]);

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function isKeyNamespaced(key, projectSlug) {
  if (!key) return false;
  if (ALLOWED_SHARED_KEYS.has(key)) return true;

  const normalizedKey = key.toLowerCase().replace(/[-_]/g, "");
  const normalizedSlug = String(projectSlug || "")
    .toLowerCase()
    .replace(/[-_]/g, "");

  if (!normalizedSlug) return false;
  return normalizedKey.includes(normalizedSlug);
}

function stripComments(code) {
  return String(code || "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
}

function validateStorageKeysInSource(source, projectSlug, filePath = "script.js") {
  const issues = [];
  const cleaned = stripComments(source);
  const storageRegex =
    /\b(localStorage|sessionStorage)\.(getItem|setItem|removeItem)\(\s*(['"`])([^'"`]+)\3/g;

  let match;
  while ((match = storageRegex.exec(cleaned)) !== null) {
    const storageType = match[1];
    const method = match[2];
    const key = match[4];

    if (!isKeyNamespaced(key, projectSlug)) {
      issues.push({
        file: filePath,
        project: projectSlug,
        storage: storageType,
        method,
        key,
        rule: "unnamespaced-storage-key",
        message: `${storageType}.${method}("${key}") is not namespaced by project slug "${projectSlug}".`,
      });
    }
  }

  return issues;
}

function getJsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...getJsFiles(fullPath));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".js")) {
      results.push(fullPath);
    }
  }

  return results.sort();
}

function validateLocalStorageKeys({
  projectsDir = PROJECTS_DIR,
  repoRoot = REPO_ROOT,
} = {}) {
  const projects = discoverProjects(projectsDir, repoRoot);
  const allIssues = [];
  let checkedFiles = 0;

  for (const project of projects) {
    const jsFiles = getJsFiles(project.absPath);
    for (const absFile of jsFiles) {
      checkedFiles++;
      const relFile = toPosixPath(path.relative(repoRoot, absFile));
      const content = fs.readFileSync(absFile, "utf8");
      const fileIssues = validateStorageKeysInSource(content, project.name, relFile);
      allIssues.push(...fileIssues);
    }
  }

  return {
    checkedProjects: projects.length,
    checkedFiles,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedProjects, checkedFiles, issues } = validateLocalStorageKeys();

  console.log(
    `Scanned ${checkedFiles} JS file(s) across ${checkedProjects} mini-project(s) for storage key namespacing.`
  );

  if (issues.length === 0) {
    console.log("✅ All localStorage/sessionStorage keys are properly namespaced.");
    return 0;
  }

  console.error(`Found ${issues.length} unnamespaced storage key(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.file}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  ALLOWED_SHARED_KEYS,
  isKeyNamespaced,
  validateStorageKeysInSource,
  validateLocalStorageKeys,
  main,
};

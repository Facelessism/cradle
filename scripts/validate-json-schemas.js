const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode"]);

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function discoverJsonFiles(rootDir = REPO_ROOT) {
  const results = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".json")) {
        results.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return results.sort();
}

function validateJsonContent(rawContent, relPath = "config.json") {
  const issues = [];
  let parsed;

  try {
    parsed = JSON.parse(rawContent);
  } catch (err) {
    return [
      {
        file: relPath,
        rule: "invalid-json-syntax",
        message: `Malformed JSON: ${err.message}`,
      },
    ];
  }

  const normalizedPath = toPosixPath(relPath);

  if (normalizedPath === "package.json") {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      issues.push({
        file: relPath,
        rule: "invalid-package-json",
        message: "package.json must be a JSON object.",
      });
    } else {
      for (const field of ["name", "version", "scripts"]) {
        if (!(field in parsed)) {
          issues.push({
            file: relPath,
            rule: "missing-required-field",
            message: `package.json is missing required field "${field}".`,
          });
        }
      }
    }
  } else if (normalizedPath === "data/projects.json") {
    if (!Array.isArray(parsed)) {
      issues.push({
        file: relPath,
        rule: "invalid-projects-json",
        message: "data/projects.json must be a JSON array.",
      });
    } else {
      parsed.forEach((entry, idx) => {
        if (!entry || typeof entry !== "object") {
          issues.push({
            file: relPath,
            rule: "invalid-project-entry",
            message: `data/projects.json[${idx}] must be an object.`,
          });
          return;
        }
        for (const field of ["title", "category", "path"]) {
          if (typeof entry[field] !== "string" || !entry[field].trim()) {
            issues.push({
              file: relPath,
              rule: "missing-required-field",
              message: `data/projects.json[${idx}] is missing non-empty "${field}".`,
            });
          }
        }
      });
    }
  } else if (normalizedPath === ".lighthouserc.json") {
    if (!parsed || typeof parsed !== "object" || !parsed.ci) {
      issues.push({
        file: relPath,
        rule: "missing-required-field",
        message: '.lighthouserc.json must contain a "ci" configuration object.',
      });
    }
  }

  return issues;
}

function validateJsonSchemas({ rootDir = REPO_ROOT } = {}) {
  const files = discoverJsonFiles(rootDir);
  const allIssues = [];

  for (const absPath of files) {
    const relPath = toPosixPath(path.relative(rootDir, absPath));
    const content = fs.readFileSync(absPath, "utf8");
    allIssues.push(...validateJsonContent(content, relPath));
  }

  return {
    checkedFiles: files.length,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, issues } = validateJsonSchemas();

  console.log(`Validated ${checkedFiles} JSON file(s) for syntax and schema integrity.`);

  if (issues.length === 0) {
    console.log("✅ All JSON config and data files are valid.");
    return 0;
  }

  console.error(`Found ${issues.length} JSON validation issue(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.file}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  discoverJsonFiles,
  validateJsonContent,
  validateJsonSchemas,
  main,
};

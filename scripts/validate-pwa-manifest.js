const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode"]);
const VALID_DISPLAY_MODES = new Set([
  "fullscreen",
  "standalone",
  "minimal-ui",
  "browser",
]);
const SIZES_REGEX = /^(?:\d+x\d+(?:\s+\d+x\d+)*|any)$/i;

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function discoverManifestFiles(rootDir = REPO_ROOT) {
  const results = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (
        entry.isFile() &&
        (entry.name === "manifest.json" || entry.name === "manifest.webmanifest")
      ) {
        results.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return results.sort();
}

function isExternalOrData(url) {
  return /^(?:https?:\/\/|\/\/|data:)/i.test(String(url || "").trim());
}

function resolveLocalPath(target, manifestDir, rootDir) {
  const clean = String(target || "").split("#")[0].split("?")[0].trim();
  if (!clean) return null;
  if (clean.startsWith("/")) {
    return path.join(rootDir, clean.slice(1));
  }
  return path.resolve(manifestDir, clean);
}

function validateManifestContent(rawContent, manifestAbsPath, rootDir = REPO_ROOT) {
  const issues = [];
  const relFile = toPosixPath(path.relative(rootDir, manifestAbsPath));
  const manifestDir = path.dirname(manifestAbsPath);

  let manifest;
  try {
    manifest = JSON.parse(rawContent);
  } catch (err) {
    return [
      {
        file: relFile,
        rule: "invalid-json",
        message: `Malformed JSON: ${err.message}`,
      },
    ];
  }

  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return [
      {
        file: relFile,
        rule: "invalid-schema",
        message: "Manifest must be a JSON object.",
      },
    ];
  }

  const hasName =
    (typeof manifest.name === "string" && manifest.name.trim().length > 0) ||
    (typeof manifest.short_name === "string" && manifest.short_name.trim().length > 0);
  if (!hasName) {
    issues.push({
      file: relFile,
      rule: "missing-name",
      message: 'Manifest must define a non-empty "name" or "short_name".',
    });
  }

  if (typeof manifest.start_url !== "string" || !manifest.start_url.trim()) {
    issues.push({
      file: relFile,
      rule: "missing-start-url",
      message: 'Manifest must define a non-empty "start_url".',
    });
  } else if (!isExternalOrData(manifest.start_url)) {
    const resolvedStart = resolveLocalPath(manifest.start_url, manifestDir, rootDir);
    const exists =
      resolvedStart &&
      (fs.existsSync(resolvedStart) ||
        fs.existsSync(path.join(resolvedStart, "index.html")));
    if (!exists) {
      issues.push({
        file: relFile,
        rule: "broken-start-url",
        message: `start_url "${manifest.start_url}" does not resolve to an existing file or index.html on disk.`,
      });
    }
  }

  if (
    typeof manifest.display !== "string" ||
    !VALID_DISPLAY_MODES.has(manifest.display.trim().toLowerCase())
  ) {
    issues.push({
      file: relFile,
      rule: "invalid-display",
      message: `Invalid or missing "display" mode "${manifest.display}". Expected one of: ${[...VALID_DISPLAY_MODES].join(", ")}.`,
    });
  }

  if (!Array.isArray(manifest.icons) || manifest.icons.length === 0) {
    issues.push({
      file: relFile,
      rule: "missing-icons",
      message: 'Manifest must define a non-empty "icons" array.',
    });
  } else {
    manifest.icons.forEach((icon, idx) => {
      if (!icon || typeof icon !== "object") {
        issues.push({
          file: relFile,
          rule: "invalid-icon-entry",
          message: `icons[${idx}] must be an object.`,
        });
        return;
      }

      if (typeof icon.src !== "string" || !icon.src.trim()) {
        issues.push({
          file: relFile,
          rule: "missing-icon-src",
          message: `icons[${idx}] is missing a non-empty "src".`,
        });
      } else if (!isExternalOrData(icon.src)) {
        const resolvedIcon = resolveLocalPath(icon.src, manifestDir, rootDir);
        if (!resolvedIcon || !fs.existsSync(resolvedIcon)) {
          issues.push({
            file: relFile,
            rule: "broken-icon-path",
            message: `icons[${idx}].src "${icon.src}" does not exist on disk.`,
          });
        }
      }

      if (typeof icon.sizes !== "string" || !SIZES_REGEX.test(icon.sizes.trim())) {
        issues.push({
          file: relFile,
          rule: "invalid-icon-sizes",
          message: `icons[${idx}].sizes "${icon.sizes}" is missing or invalid (expected e.g. "192x192" or "any").`,
        });
      }
    });
  }

  return issues;
}

function validatePwaManifests({ rootDir = REPO_ROOT } = {}) {
  const files = discoverManifestFiles(rootDir);
  const allIssues = [];

  for (const absPath of files) {
    const content = fs.readFileSync(absPath, "utf8");
    allIssues.push(...validateManifestContent(content, absPath, rootDir));
  }

  return {
    checkedFiles: files.length,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, issues } = validatePwaManifests();

  console.log(`Validated ${checkedFiles} PWA manifest file(s).`);

  if (issues.length === 0) {
    console.log("✅ All PWA manifest files are valid.");
    return 0;
  }

  console.error(`Found ${issues.length} PWA manifest issue(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.file}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  VALID_DISPLAY_MODES,
  discoverManifestFiles,
  validateManifestContent,
  validatePwaManifests,
  main,
};

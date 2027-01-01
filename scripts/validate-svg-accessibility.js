const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode"]);

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function discoverTargetFiles(rootDir = REPO_ROOT) {
  const results = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const lower = entry.name.toLowerCase();
        if (lower.endsWith(".html") || lower === "thumbnail.svg") {
          results.push(fullPath);
        }
      }
    }
  }

  walk(rootDir);
  return results.sort();
}

function stripNonMarkup(content) {
  return String(content || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "");
}

function validateSvgAccessibilityContent(content, filePath = "index.html") {
  const issues = [];
  const cleaned = stripNonMarkup(content);
  const svgRegex = /<svg\b([^>]*)>([\s\S]*?)<\/svg>/gi;

  let match;
  let index = 0;
  while ((match = svgRegex.exec(cleaned)) !== null) {
    index++;
    const attrs = match[1];
    const body = match[2];

    const isDecorative = /\baria-hidden\s*=\s*["']true["']/i.test(attrs);
    if (isDecorative) continue;

    const hasImgRole = /\brole\s*=\s*["']img["']/i.test(attrs);
    const hasAriaLabel = /\baria-label\s*=\s*["'][^"']+["']/i.test(attrs);
    const hasAriaLabelledBy = /\baria-labelledby\s*=\s*["'][^"']+["']/i.test(attrs);
    const titleMatch = body.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const hasTitle = Boolean(titleMatch && titleMatch[1].trim().length > 0);

    if (!hasImgRole || (!hasAriaLabel && !hasAriaLabelledBy && !hasTitle)) {
      issues.push({
        file: filePath,
        svgIndex: index,
        rule: "svg-accessibility",
        message: `<svg> #${index} must have aria-hidden="true" (decorative) or role="img" with <title>/aria-label (informative).`,
      });
    }
  }

  return issues;
}

function validateSvgAccessibility({ rootDir = REPO_ROOT } = {}) {
  const files = discoverTargetFiles(rootDir);
  const allIssues = [];

  for (const absPath of files) {
    const relPath = toPosixPath(path.relative(rootDir, absPath));
    const content = fs.readFileSync(absPath, "utf8");
    allIssues.push(...validateSvgAccessibilityContent(content, relPath));
  }

  return {
    checkedFiles: files.length,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, issues } = validateSvgAccessibility();

  console.log(`Scanned ${checkedFiles} HTML/thumbnail.svg file(s) for SVG accessibility.`);

  if (issues.length === 0) {
    console.log("✅ All <svg> elements passed accessibility & role checks.");
    return 0;
  }

  console.error(`Found ${issues.length} SVG accessibility issue(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.file}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  discoverTargetFiles,
  stripNonMarkup,
  validateSvgAccessibilityContent,
  validateSvgAccessibility,
  main,
};

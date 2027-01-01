const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode"]);
const PLACEHOLDER_ALT_REGEX =
  /^(?:image|img|pic|picture|photo|placeholder|untitled|icon|thumbnail)$/i;

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function discoverHtmlFiles(rootDir = REPO_ROOT) {
  const results = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) {
        results.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return results.sort();
}

function stripNonMarkup(html) {
  return String(html || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "");
}

function validateImageAltTextContent(html, filePath = "index.html") {
  const issues = [];
  const cleaned = stripNonMarkup(html);
  const imgRegex = /<img\b([^>]*)>/gi;

  let match;
  let index = 0;
  while ((match = imgRegex.exec(cleaned)) !== null) {
    index++;
    const attrs = match[1];
    const altMatch = attrs.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);

    if (!altMatch) {
      issues.push({
        file: filePath,
        imgIndex: index,
        rule: "missing-alt",
        message: `<img> #${index} is missing an "alt" attribute.`,
      });
      continue;
    }

    const altText = (altMatch[1] ?? altMatch[2] ?? altMatch[3] ?? "").trim();
    if (altText.length > 0 && PLACEHOLDER_ALT_REGEX.test(altText)) {
      issues.push({
        file: filePath,
        imgIndex: index,
        alt: altText,
        rule: "placeholder-alt",
        message: `<img> #${index} uses generic placeholder alt text "${altText}".`,
      });
    }
  }

  return issues;
}

function validateImageAltText({ rootDir = REPO_ROOT } = {}) {
  const files = discoverHtmlFiles(rootDir);
  const allIssues = [];

  for (const absPath of files) {
    const relPath = toPosixPath(path.relative(rootDir, absPath));
    const content = fs.readFileSync(absPath, "utf8");
    allIssues.push(...validateImageAltTextContent(content, relPath));
  }

  return {
    checkedFiles: files.length,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, issues } = validateImageAltText();

  console.log(`Scanned ${checkedFiles} HTML file(s) for <img> alt text quality.`);

  if (issues.length === 0) {
    console.log("✅ All <img> tags have valid alt attributes.");
    return 0;
  }

  console.error(`Found ${issues.length} <img> alt text issue(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.file}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  PLACEHOLDER_ALT_REGEX,
  discoverHtmlFiles,
  stripNonMarkup,
  validateImageAltTextContent,
  validateImageAltText,
  main,
};

const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode"]);

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function discoverHtmlFiles(rootDir = REPO_ROOT) {
  const results = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase() === "index.html") {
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

function validateHtmlSemanticsContent(html, filePath = "index.html") {
  const issues = [];
  const cleaned = stripNonMarkup(html);

  // 1. Check <html lang="...">
  const htmlTagMatch = cleaned.match(/<html\b([^>]*)>/i);
  if (!htmlTagMatch) {
    issues.push({
      file: filePath,
      rule: "html-lang",
      message: "Missing <html> root element.",
    });
  } else {
    const attrs = htmlTagMatch[1];
    const langMatch = attrs.match(/\blang\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const langVal = langMatch ? (langMatch[1] ?? langMatch[2] ?? langMatch[3] ?? "").trim() : "";
    if (!langVal) {
      issues.push({
        file: filePath,
        rule: "html-lang",
        message: '<html> element is missing a non-empty "lang" attribute (e.g. lang="en").',
      });
    }
  }

  // 2. Check <main> landmark (or role="main")
  const mainMatches = cleaned.match(/<main\b[^>]*>|<[a-z0-9-]+\b[^>]*\brole\s*=\s*["']main["'][^>]*>/gi) || [];
  if (mainMatches.length === 0) {
    issues.push({
      file: filePath,
      rule: "main-landmark",
      message: 'Missing <main> landmark (or role="main").',
    });
  }

  // 3. Check single <h1> and heading hierarchy
  const headingRegex = /<(h[1-6])\b[^>]*>/gi;
  const headings = [];
  let match;
  while ((match = headingRegex.exec(cleaned)) !== null) {
    headings.push(Number(match[1].slice(1)));
  }

  const h1Count = headings.filter(level => level === 1).length;
  if (h1Count === 0) {
    issues.push({
      file: filePath,
      rule: "single-h1",
      message: "Missing <h1> heading.",
    });
  } else if (h1Count > 1) {
    issues.push({
      file: filePath,
      rule: "single-h1",
      message: `Found ${h1Count} <h1> headings; expected exactly 1.`,
    });
  }

  // 4. Check heading hierarchy (no skipped levels when descending)
  let previousLevel = 0;
  for (const level of headings) {
    if (previousLevel > 0 && level > previousLevel + 1) {
      issues.push({
        file: filePath,
        rule: "heading-hierarchy",
        message: `Heading level skipped from <h${previousLevel}> to <h${level}>.`,
      });
    }
    previousLevel = level;
  }

  return issues;
}

function validateHtmlSemantics({ rootDir = REPO_ROOT } = {}) {
  const files = discoverHtmlFiles(rootDir);
  const allIssues = [];

  for (const absPath of files) {
    const relPath = toPosixPath(path.relative(rootDir, absPath));
    const content = fs.readFileSync(absPath, "utf8");
    const fileIssues = validateHtmlSemanticsContent(content, relPath);
    allIssues.push(...fileIssues);
  }

  return {
    checkedFiles: files.length,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, issues } = validateHtmlSemantics();

  console.log(`Scanned ${checkedFiles} index.html file(s) for semantic & landmark structure.`);

  if (issues.length === 0) {
    console.log("✅ All index.html files passed semantic & landmark checks.");
    return 0;
  }

  console.error(`Found ${issues.length} semantic/landmark issue(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.file}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  discoverHtmlFiles,
  stripNonMarkup,
  validateHtmlSemanticsContent,
  validateHtmlSemantics,
  main,
};

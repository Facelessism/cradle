const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode"]);

const ALLOWED_EXTERNAL_HOSTS = new Set([
  "unpkg.com",
  "cdn.jsdelivr.net",
  "jsdelivr.net",
  "cdnjs.cloudflare.com",
  "huggingface.co",
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "ka-f.fontawesome.com",
  "kit.fontawesome.com",
]);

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
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) {
        results.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return results.sort();
}

function stripCommentsAndBodies(html) {
  return String(html || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, "$1$2")
    .replace(/(<style\b[^>]*>)[\s\S]*?(<\/style>)/gi, "$1$2");
}

function isExternalUrl(url) {
  return /^(?:https?:)?\/\//i.test(url.trim());
}

function getHostname(url) {
  try {
    const normalized = url.startsWith("//") ? `https:${url}` : url;
    return new URL(normalized).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function validateCspComplianceContent(html, filePath = "index.html") {
  const issues = [];
  const cleaned = stripCommentsAndBodies(html);

  // 1. Detect inline event handlers (onclick=, onload=, onerror=, etc.)
  const tagRegex = /<([a-z0-9-]+)\b([^>]*)>/gi;
  let tagMatch;
  while ((tagMatch = tagRegex.exec(cleaned)) !== null) {
    const tagName = tagMatch[1].toLowerCase();
    const attrs = tagMatch[2];

    const inlineHandlerRegex = /\s(on[a-z]+)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
    let handlerMatch;
    while ((handlerMatch = inlineHandlerRegex.exec(attrs)) !== null) {
      issues.push({
        file: filePath,
        rule: "inline-event-handler",
        message: `Inline event handler "${handlerMatch[1].toLowerCase()}" found on <${tagName}>.`,
      });
    }

    // 2. Detect javascript: URIs in src/href
    const jsUriRegex = /\b(?:src|href)\s*=\s*["']\s*javascript:/i;
    if (jsUriRegex.test(attrs)) {
      issues.push({
        file: filePath,
        rule: "javascript-uri",
        message: `Unsafe "javascript:" URI found on <${tagName}>.`,
      });
    }

    // 3. Check external script/style origins
    if (tagName === "script") {
      const srcMatch = attrs.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const src = srcMatch ? (srcMatch[1] ?? srcMatch[2] ?? srcMatch[3] ?? "").trim() : "";
      if (src && isExternalUrl(src)) {
        const host = getHostname(src);
        if (/^http:\/\//i.test(src) || !ALLOWED_EXTERNAL_HOSTS.has(host)) {
          issues.push({
            file: filePath,
            rule: "unpermitted-external-origin",
            message: `Unpermitted external <script> origin: "${src}".`,
          });
        }
      }
    }

    if (tagName === "link") {
      const relMatch = attrs.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const rel = relMatch ? (relMatch[1] ?? relMatch[2] ?? relMatch[3] ?? "").toLowerCase() : "";
      if (rel.includes("stylesheet")) {
        const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        const href = hrefMatch ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "").trim() : "";
        if (href && isExternalUrl(href)) {
          const host = getHostname(href);
          if (/^http:\/\//i.test(href) || !ALLOWED_EXTERNAL_HOSTS.has(host)) {
            issues.push({
              file: filePath,
              rule: "unpermitted-external-origin",
              message: `Unpermitted external stylesheet origin: "${href}".`,
            });
          }
        }
      }
    }
  }

  return issues;
}

function validateCspCompliance({ rootDir = REPO_ROOT } = {}) {
  const files = discoverHtmlFiles(rootDir);
  const allIssues = [];

  for (const absPath of files) {
    const relPath = toPosixPath(path.relative(rootDir, absPath));
    const content = fs.readFileSync(absPath, "utf8");
    const fileIssues = validateCspComplianceContent(content, relPath);
    allIssues.push(...fileIssues);
  }

  return {
    checkedFiles: files.length,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, issues } = validateCspCompliance();

  console.log(`Audited ${checkedFiles} HTML file(s) for CSP compliance.`);

  if (issues.length === 0) {
    console.log("✅ All HTML files passed CSP compliance checks.");
    return 0;
  }

  console.error(`Found ${issues.length} CSP compliance issue(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.file}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  ALLOWED_EXTERNAL_HOSTS,
  discoverHtmlFiles,
  stripCommentsAndBodies,
  validateCspComplianceContent,
  validateCspCompliance,
  main,
};

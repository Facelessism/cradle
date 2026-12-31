const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode", "tests"]);

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function discoverJsFiles(rootDir = REPO_ROOT) {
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

function isWorkerScript(cleanedCode) {
  return /\b(?:self\.)?onmessage\s*=|\bself\.addEventListener\(\s*["']message["']/.test(
    cleanedCode
  );
}

function isHostScript(cleanedCode) {
  return /\bnew\s+Worker\s*\(/.test(cleanedCode);
}

function validateWorkerFileContent(code, filePath = "worker.js") {
  const issues = [];
  const cleaned = stripComments(code);

  if (!isWorkerScript(cleaned)) {
    return issues;
  }

  const validatesType =
    /\bdata\??\.type\b|\b(?:const|let|var)\s*\{\s*[^}]*\btype\b[^}]*\}\s*=\s*(?:e|event|msg)\.data\b/.test(
      cleaned
    );
  if (!validatesType) {
    issues.push({
      file: filePath,
      rule: "worker-missing-type-validation",
      message: 'Worker message handler does not inspect or validate payload "type".',
    });
  }

  return issues;
}

function validateHostFileContent(code, filePath = "script.js") {
  const issues = [];
  const cleaned = stripComments(code);

  if (!isHostScript(cleaned)) {
    return issues;
  }

  const handlesError =
    /\.onerror\s*=|\.addEventListener\(\s*["']error["']/.test(cleaned);
  if (!handlesError) {
    issues.push({
      file: filePath,
      rule: "host-missing-onerror",
      message: 'Host script creates a Web Worker without an "onerror" or "error" event listener.',
    });
  }

  const hasMessageHandler =
    /\.onmessage\s*=|\.addEventListener\(\s*["']message["']/.test(cleaned);
  if (hasMessageHandler) {
    const validatesType =
      /\bdata\??\.type\b|\b(?:const|let|var)\s*\{\s*[^}]*\btype\b[^}]*\}\s*=\s*(?:e|event|msg)\.data\b/.test(
        cleaned
      );
    if (!validatesType) {
      issues.push({
        file: filePath,
        rule: "host-missing-type-validation",
        message: 'Host script worker message handler does not inspect or validate payload "type".',
      });
    }
  }

  return issues;
}

function validateWorkerMessages({ rootDir = REPO_ROOT } = {}) {
  const files = discoverJsFiles(rootDir);
  const allIssues = [];
  let workerCount = 0;
  let hostCount = 0;

  for (const absPath of files) {
    const relPath = toPosixPath(path.relative(rootDir, absPath));
    const content = fs.readFileSync(absPath, "utf8");
    const cleaned = stripComments(content);

    if (isWorkerScript(cleaned)) {
      workerCount++;
      allIssues.push(...validateWorkerFileContent(content, relPath));
    }
    if (isHostScript(cleaned)) {
      hostCount++;
      allIssues.push(...validateHostFileContent(content, relPath));
    }
  }

  return {
    checkedFiles: files.length,
    workerCount,
    hostCount,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, workerCount, hostCount, issues } = validateWorkerMessages();

  console.log(
    `Scanned ${checkedFiles} JS file(s) (${workerCount} worker(s), ${hostCount} host script(s)).`
  );

  if (issues.length === 0) {
    console.log("✅ All Web Worker message contracts and error handlers are valid.");
    return 0;
  }

  console.error(`Found ${issues.length} Web Worker contract issue(s):`);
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
  validateWorkerFileContent,
  validateHostFileContent,
  validateWorkerMessages,
  main,
};

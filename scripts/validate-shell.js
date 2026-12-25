const fs = require("node:fs");
const path = require("node:path");
const { SourceTextModule } = require("node:vm");
const { SHELL_ASSETS } = require("../sw.js");

function missingShellAssets(assets, root = path.resolve(__dirname, "..")) {
  const base = new URL("https://gallery.invalid/");
  const required = new Set(["./index.html", "./data/projects.json"]);
  const visited = new Set();

  function visit(specifier, parent = base) {
    const url = new URL(specifier, parent);
    if (url.origin !== base.origin || visited.has(url.href)) return;
    visited.add(url.href);
    required.add("." + url.pathname + url.search);

    const file = path.join(root, decodeURIComponent(url.pathname));
    const source = fs.readFileSync(file, "utf8");
    // Parse static imports and re-exports without running browser code.
    const module = new SourceTextModule(source, { identifier: file });
    for (const dependency of module.dependencySpecifiers) {
      visit(dependency, url);
    }
    // Literal Worker URLs resolve relative to the document.
    const workers = /new\s+Worker\s*\(\s*["']([^"']+)["']/g;
    for (const match of source.matchAll(workers)) {
      visit(match[1]);
    }
  }

  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const scripts = /<script\b[^>]*?\s+src\s*=\s*["']([^"']+)["']/gi;
  for (const match of html.matchAll(scripts)) visit(match[1]);
  return [...required].filter(asset => !assets.includes(asset));
}

if (require.main === module) {
  const missing = missingShellAssets(SHELL_ASSETS);
  if (missing.length) {
    console.error("Missing service worker shell assets:", missing.join(", "));
    process.exitCode = 1;
  } else {
    console.log("Gallery shell dependencies are precached.");
  }
}

module.exports = { missingShellAssets };

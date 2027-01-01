const fs = require("fs");
const path = require("path");

const REPO_ROOT = path.resolve(__dirname, "..");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode"]);
const WCAG_AA_RATIO = 4.5;

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function discoverCssFiles(rootDir = REPO_ROOT) {
  const results = [];

  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".css")) {
        results.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return results.sort();
}

function parseHexColor(hex) {
  const cleaned = String(hex || "").trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(cleaned)) {
    return {
      r: parseInt(cleaned[0] + cleaned[0], 16),
      g: parseInt(cleaned[1] + cleaned[1], 16),
      b: parseInt(cleaned[2] + cleaned[2], 16),
    };
  }
  if (/^[0-9a-f]{6}$/i.test(cleaned)) {
    return {
      r: parseInt(cleaned.slice(0, 2), 16),
      g: parseInt(cleaned.slice(2, 4), 16),
      b: parseInt(cleaned.slice(4, 6), 16),
    };
  }
  return null;
}

function getRelativeLuminance({ r, g, b }) {
  const toLinear = channel => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function getContrastRatio(hex1, hex2) {
  const rgb1 = parseHexColor(hex1);
  const rgb2 = parseHexColor(hex2);
  if (!rgb1 || !rgb2) return null;

  const l1 = getRelativeLuminance(rgb1);
  const l2 = getRelativeLuminance(rgb2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function isBackgroundToken(name) {
  return /(?:^|-)(?:bg|background|surface|card-bg)(?:-|$)/i.test(name);
}

function isForegroundToken(name) {
  return /(?:^|-)(?:text|fg|foreground)(?:-|$)/i.test(name) && !/muted|subtle|placeholder/i.test(name);
}

function extractHexCustomProperties(cssContent) {
  const cleaned = String(cssContent || "").replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks = [];
  const blockRegex = /([^{}]+)\{([^{}]*)\}/g;

  let blockMatch;
  while ((blockMatch = blockRegex.exec(cleaned)) !== null) {
    const selector = blockMatch[1].trim();
    const body = blockMatch[2];
    const props = {};
    const propRegex = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-f]{3,6})\b/gi;

    let propMatch;
    while ((propMatch = propRegex.exec(body)) !== null) {
      props[propMatch[1]] = propMatch[2];
    }

    if (Object.keys(props).length > 0) {
      blocks.push({ selector, props });
    }
  }

  return blocks;
}

function validateCssContrastContent(cssContent, filePath = "style.css") {
  const issues = [];
  const blocks = extractHexCustomProperties(cssContent);

  for (const { selector, props } of blocks) {
    const bgTokens = Object.entries(props).filter(([name]) => isBackgroundToken(name));
    const fgTokens = Object.entries(props).filter(([name]) => isForegroundToken(name));

    for (const [fgName, fgHex] of fgTokens) {
      for (const [bgName, bgHex] of bgTokens) {
        const ratio = getContrastRatio(fgHex, bgHex);
        if (ratio !== null && ratio < WCAG_AA_RATIO) {
          issues.push({
            file: filePath,
            selector,
            fgToken: fgName,
            fgHex,
            bgToken: bgName,
            bgHex,
            ratio: Number(ratio.toFixed(2)),
            rule: "wcag-aa-contrast",
            message: `Low contrast (${ratio.toFixed(2)}:1 < ${WCAG_AA_RATIO}:1) in "${selector}" between ${fgName} (${fgHex}) and ${bgName} (${bgHex}).`,
          });
        }
      }
    }
  }

  return issues;
}

function validateCssContrast({ rootDir = REPO_ROOT } = {}) {
  const files = discoverCssFiles(rootDir);
  const allIssues = [];

  for (const absPath of files) {
    const relPath = toPosixPath(path.relative(rootDir, absPath));
    const content = fs.readFileSync(absPath, "utf8");
    allIssues.push(...validateCssContrastContent(content, relPath));
  }

  return {
    checkedFiles: files.length,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedFiles, issues } = validateCssContrast();

  console.log(`Checked ${checkedFiles} CSS file(s) for WCAG 2.1 AA (4.5:1) color contrast.`);

  if (issues.length === 0) {
    console.log("✅ All CSS custom property color pairs meet WCAG 2.1 AA contrast.");
    return 0;
  }

  console.error(`Found ${issues.length} low-contrast CSS color pair(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.file}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  WCAG_AA_RATIO,
  discoverCssFiles,
  parseHexColor,
  getRelativeLuminance,
  getContrastRatio,
  extractHexCustomProperties,
  validateCssContrastContent,
  validateCssContrast,
  main,
};

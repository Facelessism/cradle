const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  parseHexColor,
  getContrastRatio,
  validateCssContrastContent,
  validateCssContrast,
} = require("../scripts/validate-color-contrast-css");

test("parseHexColor and getContrastRatio compute accurate WCAG ratios", () => {
  assert.deepEqual(parseHexColor("#fff"), { r: 255, g: 255, b: 255 });
  assert.deepEqual(parseHexColor("#000000"), { r: 0, g: 0, b: 0 });
  assert.equal(Math.round(getContrastRatio("#ffffff", "#000000")), 21);
  assert.equal(getContrastRatio("#ffffff", "#ffffff"), 1);
});

test("validateCssContrastContent passes high-contrast CSS custom property pairs", () => {
  const css = `
    :root {
      --bg-primary: #0f172a;
      --text-primary: #f8fafc;
    }
    .light-theme {
      --bg-primary: #ffffff;
      --text-primary: #111827;
    }
  `;
  assert.deepEqual(validateCssContrastContent(css), []);
});

test("validateCssContrastContent flags low-contrast foreground/background pairs", () => {
  const css = `
    :root {
      --bg-primary: #ffffff;
      --text-primary: #cccccc;
    }
  `;
  const issues = validateCssContrastContent(css, "style.css");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].rule, "wcag-aa-contrast");
  assert.ok(issues[0].ratio < 4.5);
});

test("validateCssContrast scans CSS files in directory tree", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-css-contrast-"));
  const projDir = path.join(tmpRoot, "projects", "misc", "demo");
  fs.mkdirSync(projDir, { recursive: true });

  fs.writeFileSync(
    path.join(projDir, "style.css"),
    `:root { --bg: #000000; --text: #ffffff; }`
  );

  const result = validateCssContrast({ rootDir: tmpRoot });
  assert.equal(result.checkedFiles, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

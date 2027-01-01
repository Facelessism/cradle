const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  discoverTargetFiles,
  validateSvgAccessibilityContent,
  validateSvgAccessibility,
} = require("../scripts/validate-svg-accessibility");

test("validateSvgAccessibilityContent accepts decorative aria-hidden=true and informative role=img + title/aria-label", () => {
  const html = `
    <html lang="en">
      <body>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M0 0" /></svg>
        <svg role="img" aria-label="Chart icon" viewBox="0 0 24 24"><rect /></svg>
        <svg role="img" viewBox="0 0 24 24"><title>Logo</title><circle /></svg>
      </body>
    </html>
  `;
  assert.deepEqual(validateSvgAccessibilityContent(html), []);
});

test("validateSvgAccessibilityContent flags svgs missing aria-hidden or role=img + accessible name", () => {
  const html = `
    <html lang="en">
      <body>
        <svg viewBox="0 0 24 24"><path d="M0 0" /></svg>
        <svg role="img" viewBox="0 0 24 24"><title>   </title></svg>
      </body>
    </html>
  `;
  const issues = validateSvgAccessibilityContent(html);
  assert.equal(issues.length, 2);
  assert.ok(issues.every(i => i.rule === "svg-accessibility"));
});

test("validateSvgAccessibilityContent ignores svgs inside script tags and comments", () => {
  const html = `
    <html lang="en">
      <body>
        <!-- <svg><path /></svg> -->
        <script>const icon = "<svg><path /></svg>";</script>
      </body>
    </html>
  `;
  assert.deepEqual(validateSvgAccessibilityContent(html), []);
});

test("discoverTargetFiles and validateSvgAccessibility scan HTML and thumbnail.svg files", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-svg-a11y-"));
  const miniDir = path.join(tmpRoot, "projects", "misc", "demo");
  fs.mkdirSync(miniDir, { recursive: true });

  fs.writeFileSync(
    path.join(miniDir, "index.html"),
    `<html lang="en"><body><svg aria-hidden="true"></svg></body></html>`
  );
  fs.writeFileSync(
    path.join(miniDir, "thumbnail.svg"),
    `<svg role="img" aria-label="Demo thumbnail"><rect /></svg>`
  );

  const files = discoverTargetFiles(tmpRoot);
  assert.equal(files.length, 2);

  const result = validateSvgAccessibility({ rootDir: tmpRoot });
  assert.equal(result.checkedFiles, 2);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

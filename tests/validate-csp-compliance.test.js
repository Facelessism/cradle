const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  discoverHtmlFiles,
  validateCspComplianceContent,
  validateCspCompliance,
} = require("../scripts/validate-csp-compliance");

test("validateCspComplianceContent passes clean HTML with permitted CDN and local assets", () => {
  const html = `
    <!doctype html>
    <html lang="en">
      <head>
        <link rel="stylesheet" href="style.css" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter&display=swap" />
      </head>
      <body>
        <button id="btn" type="button">Click</button>
        <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
        <script src="script.js"></script>
      </body>
    </html>
  `;
  assert.deepEqual(validateCspComplianceContent(html), []);
});

test("validateCspComplianceContent flags inline event handlers", () => {
  const html = `
    <html lang="en">
      <body onload="init()">
        <button onclick="doThing()">Go</button>
      </body>
    </html>
  `;
  const issues = validateCspComplianceContent(html);
  assert.equal(issues.length, 2);
  assert.ok(issues.every(i => i.rule === "inline-event-handler"));
});

test("validateCspComplianceContent flags javascript: URIs", () => {
  const html = `<html lang="en"><body><a href="javascript:void(0)">Link</a></body></html>`;
  const issues = validateCspComplianceContent(html);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].rule, "javascript-uri");
});

test("validateCspComplianceContent flags unpermitted or insecure external script/style origins", () => {
  const html = `
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://evil.example.com/theme.css" />
        <script src="http://cdn.jsdelivr.net/npm/insecure.js"></script>
      </head>
      <body></body>
    </html>
  `;
  const issues = validateCspComplianceContent(html);
  assert.equal(issues.length, 2);
  assert.ok(issues.every(i => i.rule === "unpermitted-external-origin"));
});

test("validateCspComplianceContent ignores inline handler strings inside script bodies and comments", () => {
  const html = `
    <html lang="en">
      <body>
        <!-- <button onclick="ignored()">Ignored</button> -->
        <script>
          const s = '<button onclick="alert(1)">x</button>';
        </script>
      </body>
    </html>
  `;
  assert.deepEqual(validateCspComplianceContent(html), []);
});

test("discoverHtmlFiles and validateCspCompliance scan directory tree and skip node_modules", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-csp-"));
  const miniDir = path.join(tmpRoot, "projects", "misc", "demo");
  const nmDir = path.join(tmpRoot, "node_modules", "pkg");

  fs.mkdirSync(miniDir, { recursive: true });
  fs.mkdirSync(nmDir, { recursive: true });

  fs.writeFileSync(
    path.join(miniDir, "index.html"),
    `<html lang="en"><body><button id="ok">OK</button></body></html>`
  );
  fs.writeFileSync(
    path.join(nmDir, "index.html"),
    `<html lang="en"><body><button onclick="bad()">Bad</button></body></html>`
  );

  const files = discoverHtmlFiles(tmpRoot);
  assert.equal(files.length, 1);

  const result = validateCspCompliance({ rootDir: tmpRoot });
  assert.equal(result.checkedFiles, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

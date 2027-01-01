const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  validateImageAltTextContent,
  validateImageAltText,
} = require("../scripts/validate-image-alt-text");

test("validateImageAltTextContent passes descriptive alt and decorative empty alt", () => {
  const html = `
    <html lang="en">
      <body>
        <img src="chart.png" alt="Monthly revenue bar chart" />
        <img src="spacer.png" alt="" />
      </body>
    </html>
  `;
  assert.deepEqual(validateImageAltTextContent(html), []);
});

test("validateImageAltTextContent flags missing alt and generic placeholder alt text", () => {
  const html = `
    <html lang="en">
      <body>
        <img src="a.png" />
        <img src="b.png" alt="image" />
        <img src="c.png" alt="pic" />
      </body>
    </html>
  `;
  const issues = validateImageAltTextContent(html);
  assert.equal(issues.length, 3);
  assert.equal(issues[0].rule, "missing-alt");
  assert.equal(issues[1].rule, "placeholder-alt");
  assert.equal(issues[2].rule, "placeholder-alt");
});

test("validateImageAltTextContent ignores img tags inside script blocks and comments", () => {
  const html = `
    <html lang="en">
      <body>
        <!-- <img src="old.png" /> -->
        <script>const html = '<img src="dyn.png">';</script>
      </body>
    </html>
  `;
  assert.deepEqual(validateImageAltTextContent(html), []);
});

test("validateImageAltText scans HTML files in directory tree", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-img-alt-"));
  const projDir = path.join(tmpRoot, "projects", "misc", "demo");
  fs.mkdirSync(projDir, { recursive: true });

  fs.writeFileSync(
    path.join(projDir, "index.html"),
    `<html lang="en"><body><img src="ok.png" alt="Demo preview" /></body></html>`
  );

  const result = validateImageAltText({ rootDir: tmpRoot });
  assert.equal(result.checkedFiles, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

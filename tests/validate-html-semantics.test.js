const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  discoverHtmlFiles,
  validateHtmlSemanticsContent,
  validateHtmlSemantics,
} = require("../scripts/validate-html-semantics");

test("validateHtmlSemanticsContent passes valid semantic HTML", () => {
  const html = `
    <!doctype html>
    <html lang="en">
      <head><title>Valid Mini</title></head>
      <body>
        <header><h1>Mini Title</h1></header>
        <main>
          <section>
            <h2>Section</h2>
            <h3>Subsection</h3>
          </section>
          <section>
            <h2>Another Section</h2>
          </section>
        </main>
      </body>
    </html>
  `;
  const issues = validateHtmlSemanticsContent(html, "projects/misc/valid/index.html");
  assert.deepEqual(issues, []);
});

test("validateHtmlSemanticsContent flags missing or empty html lang attribute", () => {
  const noLang = `<html><body><main><h1>Title</h1></main></body></html>`;
  const emptyLang = `<html lang="  "><body><main><h1>Title</h1></main></body></html>`;

  const issues1 = validateHtmlSemanticsContent(noLang);
  const issues2 = validateHtmlSemanticsContent(emptyLang);

  assert.ok(issues1.some(i => i.rule === "html-lang"));
  assert.ok(issues2.some(i => i.rule === "html-lang"));
});

test("validateHtmlSemanticsContent flags missing main landmark and accepts role=main", () => {
  const noMain = `<html lang="en"><body><div><h1>Title</h1></div></body></html>`;
  const roleMain = `<html lang="en"><body><div role="main"><h1>Title</h1></div></body></html>`;

  assert.ok(validateHtmlSemanticsContent(noMain).some(i => i.rule === "main-landmark"));
  assert.deepEqual(validateHtmlSemanticsContent(roleMain), []);
});

test("validateHtmlSemanticsContent flags missing or multiple h1 headings", () => {
  const noH1 = `<html lang="en"><body><main><h2>Sub</h2></main></body></html>`;
  const twoH1 = `<html lang="en"><body><main><h1>One</h1><h1>Two</h1></main></body></html>`;

  assert.ok(validateHtmlSemanticsContent(noH1).some(i => i.rule === "single-h1"));
  assert.ok(validateHtmlSemanticsContent(twoH1).some(i => i.rule === "single-h1"));
});

test("validateHtmlSemanticsContent flags skipped heading levels", () => {
  const skipped = `
    <html lang="en">
      <body>
        <main>
          <h1>Main</h1>
          <h3>Skipped H2</h3>
        </main>
      </body>
    </html>
  `;
  const issues = validateHtmlSemanticsContent(skipped);
  assert.ok(issues.some(i => i.rule === "heading-hierarchy"));
});

test("validateHtmlSemanticsContent ignores headings inside script tags and comments", () => {
  const html = `
    <html lang="en">
      <body>
        <main>
          <h1>Main</h1>
          <!-- <h3>Commented out</h3> -->
          <script>const tpl = "<h1>Fake</h1><h4>Skipped</h4>";</script>
        </main>
      </body>
    </html>
  `;
  assert.deepEqual(validateHtmlSemanticsContent(html), []);
});

test("discoverHtmlFiles and validateHtmlSemantics scan directory tree and skip node_modules", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-html-sem-"));
  const miniDir = path.join(tmpRoot, "projects", "misc", "demo");
  const nmDir = path.join(tmpRoot, "node_modules", "pkg");

  fs.mkdirSync(miniDir, { recursive: true });
  fs.mkdirSync(nmDir, { recursive: true });

  fs.writeFileSync(
    path.join(miniDir, "index.html"),
    `<html lang="en"><body><main><h1>Demo</h1></main></body></html>`
  );
  fs.writeFileSync(
    path.join(nmDir, "index.html"),
    `<html><body>bad</body></html>`
  );

  const files = discoverHtmlFiles(tmpRoot);
  assert.equal(files.length, 1);

  const result = validateHtmlSemantics({ rootDir: tmpRoot });
  assert.equal(result.checkedFiles, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

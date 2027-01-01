const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  isCanvasProject,
  validateCanvasProjectContent,
  validateCanvasHiDpi,
} = require("../scripts/validate-canvas-hidpi");

test("isCanvasProject detects <canvas> tags and getContext calls", () => {
  assert.equal(isCanvasProject(`<canvas id="c"></canvas>`, ""), true);
  assert.equal(isCanvasProject(`<div></div>`, `const ctx = el.getContext("2d");`), true);
  assert.equal(isCanvasProject(`<div></div>`, `console.log("no canvas");`), false);
});

test("validateCanvasProjectContent passes canvas project with devicePixelRatio and resize handling", () => {
  const html = `<canvas id="stage"></canvas>`;
  const js = `
    function resize() {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
    }
    window.addEventListener("resize", resize);
  `;
  assert.deepEqual(validateCanvasProjectContent(html, js), []);
});

test("validateCanvasProjectContent flags missing devicePixelRatio and resize listener", () => {
  const html = `<canvas id="stage"></canvas>`;
  const js = `const ctx = canvas.getContext("2d"); ctx.fillRect(0, 0, 100, 100);`;
  const issues = validateCanvasProjectContent(html, js, "projects/games/demo/");
  const rules = new Set(issues.map(i => i.rule));
  assert.ok(rules.has("canvas-missing-hidpi"));
  assert.ok(rules.has("canvas-missing-resize"));
});

test("validateCanvasHiDpi scans mini-project directories", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-canvas-hidpi-"));
  const projectsDir = path.join(tmpRoot, "projects");
  const canvasDir = path.join(projectsDir, "math", "plot");
  const nonCanvasDir = path.join(projectsDir, "misc", "text");

  fs.mkdirSync(canvasDir, { recursive: true });
  fs.mkdirSync(nonCanvasDir, { recursive: true });

  fs.writeFileSync(path.join(canvasDir, "index.html"), `<canvas id="c"></canvas>`);
  fs.writeFileSync(
    path.join(canvasDir, "script.js"),
    `const dpr = window.devicePixelRatio; new ResizeObserver(() => {}).observe(c);`
  );

  fs.writeFileSync(path.join(nonCanvasDir, "index.html"), `<main><h1>Text</h1></main>`);
  fs.writeFileSync(path.join(nonCanvasDir, "script.js"), `console.log("hi");`);

  const result = validateCanvasHiDpi({ projectsDir, repoRoot: tmpRoot });
  assert.equal(result.checkedProjects, 2);
  assert.equal(result.canvasProjects, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

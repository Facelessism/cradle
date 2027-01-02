const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  validateTimerCleanupContent,
  validateTimerCleanup,
} = require("../scripts/validate-timer-cleanup");

test("validateTimerCleanupContent passes when clearInterval and cancelAnimationFrame are present", () => {
  const code = `
    const id = setInterval(() => {}, 1000);
    clearInterval(id);
    const raf = requestAnimationFrame(loop);
    cancelAnimationFrame(raf);
  `;
  assert.deepEqual(validateTimerCleanupContent(code), []);
});

test("validateTimerCleanupContent passes when pagehide cleanup is registered", () => {
  const code = `
    requestAnimationFrame(loop);
    window.addEventListener("pagehide", () => { running = false; });
  `;
  assert.deepEqual(validateTimerCleanupContent(code), []);
});

test("validateTimerCleanupContent flags uncleaned setInterval and requestAnimationFrame", () => {
  const code = `
    setInterval(() => tick(), 100);
    requestAnimationFrame(draw);
  `;
  const issues = validateTimerCleanupContent(code, "script.js");
  assert.equal(issues.length, 2);
  assert.equal(issues[0].rule, "missing-interval-cleanup");
  assert.equal(issues[1].rule, "missing-raf-cleanup");
});

test("validateTimerCleanupContent ignores commented-out timer calls", () => {
  const code = `
    // setInterval(() => {}, 100);
    /* requestAnimationFrame(draw); */
  `;
  assert.deepEqual(validateTimerCleanupContent(code), []);
});

test("validateTimerCleanup scans directory tree", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-timer-clean-"));
  const projDir = path.join(tmpRoot, "projects", "games", "demo");
  fs.mkdirSync(projDir, { recursive: true });

  fs.writeFileSync(
    path.join(projDir, "script.js"),
    `const t = setInterval(() => {}, 500); clearInterval(t);`
  );

  const result = validateTimerCleanup({ rootDir: projDir, repoRoot: tmpRoot });
  assert.equal(result.checkedFiles, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

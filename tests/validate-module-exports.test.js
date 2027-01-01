const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  validateModuleExportsContent,
  validateModuleExports,
} = require("../scripts/validate-module-exports");

test("validateModuleExportsContent passes guarded module.exports", () => {
  const code = `
    function add(a, b) { return a + b; }
    if (typeof module !== "undefined" && module.exports) {
      module.exports = { add };
    }
  `;
  assert.deepEqual(validateModuleExportsContent(code, "mathEngine.js"), []);
});

test("validateModuleExportsContent flags unguarded module.exports", () => {
  const code = `
    function parse(x) { return x; }
    module.exports = { parse };
  `;
  const issues = validateModuleExportsContent(code, "myParser.js");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].rule, "unguarded-module-exports");
});

test("validateModuleExportsContent ignores commented-out module.exports", () => {
  const code = `
    // module.exports = { foo };
    const x = 1;
  `;
  assert.deepEqual(validateModuleExportsContent(code), []);
});

test("validateModuleExports scans directory tree", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-mod-exp-"));
  const projDir = path.join(tmpRoot, "projects", "games", "demo");
  fs.mkdirSync(projDir, { recursive: true });

  fs.writeFileSync(
    path.join(projDir, "demoEngine.js"),
    `if (typeof module !== "undefined") { module.exports = {}; }`
  );

  const result = validateModuleExports({ rootDir: projDir, repoRoot: tmpRoot });
  assert.equal(result.checkedFiles, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

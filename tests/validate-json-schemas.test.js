const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  validateJsonContent,
  validateJsonSchemas,
} = require("../scripts/validate-json-schemas");

test("validateJsonContent passes valid package.json and data/projects.json", () => {
  assert.deepEqual(
    validateJsonContent(
      JSON.stringify({ name: "cradle", version: "1.0.0", scripts: {} }),
      "package.json"
    ),
    []
  );
  assert.deepEqual(
    validateJsonContent(
      JSON.stringify([{ title: "Demo", category: "misc", path: "projects/misc/demo/" }]),
      "data/projects.json"
    ),
    []
  );
});

test("validateJsonContent flags trailing commas and malformed JSON", () => {
  const issues = validateJsonContent(`{"name": "cradle",}`, "package.json");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].rule, "invalid-json-syntax");
});

test("validateJsonContent flags missing required fields in known config files", () => {
  const pkgIssues = validateJsonContent(JSON.stringify({ name: "cradle" }), "package.json");
  assert.equal(pkgIssues.length, 2);

  const lhciIssues = validateJsonContent(JSON.stringify({}), ".lighthouserc.json");
  assert.equal(lhciIssues.length, 1);
  assert.equal(lhciIssues[0].rule, "missing-required-field");
});

test("validateJsonSchemas scans directory tree and skips node_modules", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-json-schema-"));
  const nmDir = path.join(tmpRoot, "node_modules", "pkg");
  fs.mkdirSync(nmDir, { recursive: true });

  fs.writeFileSync(
    path.join(tmpRoot, "package.json"),
    JSON.stringify({ name: "test", version: "1.0.0", scripts: {} })
  );
  fs.writeFileSync(path.join(nmDir, "bad.json"), "{ invalid");

  const result = validateJsonSchemas({ rootDir: tmpRoot });
  assert.equal(result.checkedFiles, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

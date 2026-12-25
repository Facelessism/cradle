const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  hashFile,
  extractReferences,
  scanProject,
  verifyInventory,
} = require("../scripts/asset-pipeline");

function fixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-pipeline-"));
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(root, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  return root;
}

test("creates SHA-256 content hashes", () => {
  const root = fixture({ "a.txt": "hello" });
  try {
    assert.match(hashFile(path.join(root, "a.txt")), /^[a-f0-9]{64}$/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("extracts local references and ignores external URLs", () => {
  assert.deepEqual(
    extractReferences(
      '<img src="logo.png"><script src="https://example.com/a.js"></script>url("bg.webp")'
    ).sort(),
    ["bg.webp", "logo.png"]
  );
});

test("inventories files and detects duplicate content", () => {
  const root = fixture({
    "index.html": '<img src="logo.png">',
    "logo.png": "same",
    "copy.png": "same",
  });
  try {
    const result = scanProject(root, { repoRoot: path.dirname(root) });
    assert.equal(result.fileCount, 3);
    assert.equal(result.duplicates.length, 1);
    assert.equal(result.missingReferences.length, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("detects missing references and oversized assets", () => {
  const root = fixture({
    "index.html": '<img src="missing.png">',
    "large.png": "123456789",
  });
  try {
    const result = scanProject(root, {
      repoRoot: path.dirname(root),
      maxSizeBytes: 5,
    });
    assert.equal(result.missingReferences.length, 1);
    assert.equal(result.oversized.length, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("integrity verification detects modified and missing files", () => {
  const root = fixture({ "project/a.txt": "original" });
  try {
    const report = {
      projects: [
        {
          project: "project",
          inventory: [
            {
              path: "a.txt",
              sha256: hashFile(path.join(root, "project/a.txt")),
            },
          ],
        },
      ],
    };
    assert.equal(verifyInventory(report, root).invalid, 0);
    fs.writeFileSync(path.join(root, "project/a.txt"), "changed");
    assert.equal(verifyInventory(report, root).invalid, 1);
    fs.unlinkSync(path.join(root, "project/a.txt"));
    assert.equal(verifyInventory(report, root).invalid, 1);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("scanner does not modify original assets", () => {
  const root = fixture({ "image.png": "original" });
  const file = path.join(root, "image.png");
  try {
    const before = fs.readFileSync(file);
    scanProject(root, { repoRoot: path.dirname(root) });
    assert.deepEqual(fs.readFileSync(file), before);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

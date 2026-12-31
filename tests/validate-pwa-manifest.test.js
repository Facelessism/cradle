const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  discoverManifestFiles,
  validateManifestContent,
  validatePwaManifests,
} = require("../scripts/validate-pwa-manifest");

test("validatePwaManifests passes a valid manifest with existing icon and start_url", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-pwa-valid-"));
  fs.mkdirSync(path.join(tmpRoot, "assets"), { recursive: true });
  fs.writeFileSync(path.join(tmpRoot, "index.html"), "<!doctype html>");
  fs.writeFileSync(path.join(tmpRoot, "assets", "icon-192.png"), "png");
  fs.writeFileSync(
    path.join(tmpRoot, "manifest.json"),
    JSON.stringify({
      name: "Cradle",
      short_name: "Cradle",
      start_url: "./index.html",
      display: "standalone",
      icons: [{ src: "assets/icon-192.png", sizes: "192x192", type: "image/png" }],
    })
  );

  const files = discoverManifestFiles(tmpRoot);
  assert.equal(files.length, 1);

  const result = validatePwaManifests({ rootDir: tmpRoot });
  assert.equal(result.checkedFiles, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

test("validateManifestContent flags missing icon files, invalid sizes, bad display, and broken start_url", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-pwa-bad-"));
  const manifestPath = path.join(tmpRoot, "manifest.webmanifest");

  const raw = JSON.stringify({
    name: "Broken App",
    start_url: "./missing.html",
    display: "popup",
    icons: [{ src: "assets/missing.png", sizes: "large" }],
  });

  const issues = validateManifestContent(raw, manifestPath, tmpRoot);
  const rules = new Set(issues.map(i => i.rule));

  assert.ok(rules.has("broken-start-url"));
  assert.ok(rules.has("invalid-display"));
  assert.ok(rules.has("broken-icon-path"));
  assert.ok(rules.has("invalid-icon-sizes"));

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

test("validateManifestContent flags malformed JSON", () => {
  const issues = validateManifestContent("{ bad json", "/tmp/manifest.json", "/tmp");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].rule, "invalid-json");
});

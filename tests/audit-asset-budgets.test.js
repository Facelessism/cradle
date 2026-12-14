import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
    auditProjectsAssetBudgets,
    formatAssetBudgetReport,
} from "../scripts/audit-asset-budgets.js";

function writeFileFixture(rootDir, relPath, content) {
    const fullPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, "utf8");
}

describe("scripts/audit-asset-budgets.js", () => {
    let tempRoot;

    beforeEach(() => {
        tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-asset-budget-"));
        writeFileFixture(tempRoot, "index.html", "<!doctype html>");
        writeFileFixture(tempRoot, "scripts/theme.js", "export const theme = 'dark';");
    });

    afterEach(() => {
        fs.rmSync(tempRoot, { recursive: true, force: true });
    });

    it("passes when all local src/href references resolve and budgets are respected", () => {
        writeFileFixture(
            tempRoot,
            "projects/dev-tools/clean-mini/index.html",
            `<!DOCTYPE html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="style.css" />
  </head>
  <body>
    <main>
      <a href="../../../index.html">Back to Home</a>
    </main>
    <script type="module" src="../../../scripts/theme.js"></script>
    <script type="module" src="script.js"></script>
  </body>
</html>`
        );
        writeFileFixture(tempRoot, "projects/dev-tools/clean-mini/style.css", "body { margin: 0; }");
        writeFileFixture(tempRoot, "projects/dev-tools/clean-mini/script.js", "console.log('ok');");

        const summary = auditProjectsAssetBudgets({ rootDir: tempRoot });
        assert.equal(summary.passed, true);
        assert.equal(summary.minisAudited, 1);
        assert.equal(summary.totalViolations, 0);
        assert.match(formatAssetBudgetReport(summary), /\[PASS\]/);
    });

    it("rejects external third-party CDN script and stylesheet references", () => {
        writeFileFixture(
            tempRoot,
            "projects/math/cdn-mini/index.html",
            `<!DOCTYPE html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="https://cdn.example.com/lib.css" />
  </head>
  <body>
    <main>CDN Test</main>
    <script src="https://unpkg.com/some-library@1.0.0/dist/index.js"></script>
  </body>
</html>`
        );

        const summary = auditProjectsAssetBudgets({ rootDir: tempRoot });
        assert.equal(summary.passed, false);
        assert.equal(summary.totalViolations, 2);

        const rules = summary.reports[0].violations.map((v) => v.rule);
        assert.ok(rules.every((r) => r === "external-runtime-dependency"));
        assert.ok(
            summary.reports[0].violations.some((v) => v.message.includes("https://unpkg.com/"))
        );
    });

    it("detects broken relative script and stylesheet paths on disk", () => {
        writeFileFixture(
            tempRoot,
            "projects/games/broken-links/index.html",
            `<!DOCTYPE html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="missing-style.css" />
  </head>
  <body>
    <main>Broken Links</main>
    <script type="module" src="./does-not-exist.js"></script>
  </body>
</html>`
        );

        const summary = auditProjectsAssetBudgets({ rootDir: tempRoot });
        assert.equal(summary.passed, false);
        assert.equal(summary.totalViolations, 2);

        const violations = summary.reports[0].violations;
        assert.ok(violations.every((v) => v.rule === "broken-local-asset-path"));
        assert.ok(violations.some((v) => v.message.includes("missing-style.css")));
        assert.ok(violations.some((v) => v.message.includes("./does-not-exist.js")));
    });

    it("enforces per-file byte size thresholds", () => {
        writeFileFixture(
            tempRoot,
            "projects/editor/oversized-mini/index.html",
            `<!DOCTYPE html>
<html lang="en">
  <body>
    <main>Oversized Asset Test</main>
    <script type="module" src="huge.js"></script>
  </body>
</html>`
        );
        writeFileFixture(
            tempRoot,
            "projects/editor/oversized-mini/huge.js",
            "const payload = '" + "x".repeat(4096) + "';"
        );

        const summary = auditProjectsAssetBudgets({
            rootDir: tempRoot,
            maxFileBytes: 2048,
            maxMiniBytes: 10240,
        });

        assert.equal(summary.passed, false);
        assert.equal(summary.totalViolations, 1);
        assert.equal(summary.reports[0].violations[0].rule, "file-size-budget-exceeded");
        assert.match(summary.reports[0].violations[0].file, /huge\.js$/);

        const cliPath = path.resolve(process.cwd(), "scripts", "audit-asset-budgets.js");
        const run = spawnSync(process.execPath, [cliPath, "--json"], {
            cwd: tempRoot,
            encoding: "utf8",
        });
        assert.equal(typeof run.status, "number");
    });
});
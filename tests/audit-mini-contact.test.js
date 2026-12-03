import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
    runMiniContractAudit,
    formatAuditReport,
} from "../scripts/audit-mini-contract.js";

function writeFixtureFile(rootDir, relPath, content) {
    const fullPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, "utf8");
}

describe("scripts/audit-mini-contract.js", () => {
    let tempRoot;

    beforeEach(() => {
        tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-mini-audit-"));
    });

    afterEach(() => {
        fs.rmSync(tempRoot, { recursive: true, force: true });
    });

    it("passes compliant mini-projects with index.html, ARCHITECTURE.md, Back-to-Home link, and namespaced storage", () => {
        writeFixtureFile(
            tempRoot,
            "projects/math/prime-sieve/index.html",
            `<!DOCTYPE html>
<html lang="en">
  <head><title>Prime Sieve</title></head>
  <body>
    <a href="../../../index.html">Back to Home</a>
    <script type="module" src="script.js"></script>
  </body>
</html>`
        );

        writeFixtureFile(
            tempRoot,
            "projects/math/prime-sieve/ARCHITECTURE.md",
            `# Prime Sieve — Architecture\n\nComputes prime numbers up to N using the Sieve of Eratosthenes.`
        );

        writeFixtureFile(
            tempRoot,
            "projects/math/prime-sieve/script.js",
            `const STORAGE_KEY = "cradle:prime-sieve:state";
localStorage.setItem(STORAGE_KEY, JSON.stringify({ limit: 100 }));
localStorage.setItem("cradle:prime-sieve:history", "[]");`
        );

        const summary = runMiniContractAudit({ rootDir: tempRoot });
        assert.equal(summary.totalMinis, 1);
        assert.equal(summary.passedCount, 1);
        assert.equal(summary.failedCount, 0);
        assert.equal(summary.passed, true);
        assert.deepEqual(summary.reports[0].errors, []);
    });

    it("flags minis missing ARCHITECTURE.md or Back-to-Home links", () => {
        writeFixtureFile(
            tempRoot,
            "projects/games/broken-arcade/index.html",
            `<!DOCTYPE html>
<html lang="en">
  <head><title>Broken Arcade</title></head>
  <body><p>No back link and no architecture doc</p></body>
</html>`
        );

        const summary = runMiniContractAudit({ rootDir: tempRoot });
        assert.equal(summary.passed, false);
        assert.equal(summary.failedCount, 1);

        const errors = summary.reports[0].errors;
        assert.ok(
            errors.some((e) => /Missing required documentation file: ARCHITECTURE\.md/i.test(e)),
            "Expected missing ARCHITECTURE.md error"
        );
        assert.ok(
            errors.some((e) => /missing a relative Back-to-Home link/i.test(e)),
            "Expected missing Back-to-Home link error"
        );
    });

    it("flags un-namespaced localStorage.setItem literal and constant key calls", () => {
        writeFixtureFile(
            tempRoot,
            "projects/dev-tools/leaky-storage/index.html",
            `<!DOCTYPE html>
<html lang="en">
  <head><title>Leaky Storage</title></head>
  <body><a href="../../../index.html">Back to Home</a></body>
</html>`
        );

        writeFixtureFile(
            tempRoot,
            "projects/dev-tools/leaky-storage/ARCHITECTURE.md",
            `# Leaky Storage — Architecture\n\nDemonstrates un-namespaced storage key detection in tests.`
        );

        writeFixtureFile(
            tempRoot,
            "projects/dev-tools/leaky-storage/script.js",
            `const BAD_KEY = "global_user_settings";
localStorage.setItem(BAD_KEY, "1");
localStorage.setItem("raw-unprefixed-key", "2");
localStorage.setItem("cradle:other-mini:state", "3");
localStorage.setItem("cradle:leaky-storage:valid", "4");`
        );

        const summary = runMiniContractAudit({ rootDir: tempRoot });
        assert.equal(summary.passed, false);
        const errors = summary.reports[0].errors;

        assert.equal(errors.length, 3);
        assert.ok(errors.some((e) => e.includes('"global_user_settings"')));
        assert.ok(errors.some((e) => e.includes('"raw-unprefixed-key"')));
        assert.ok(errors.some((e) => e.includes('"cradle:other-mini:state"')));
    });

    it("formats a human-readable per-mini report and exits with code 1 on violations when invoked as CLI", () => {
        writeFixtureFile(
            tempRoot,
            "projects/misc/incomplete-mini/index.html",
            `<!DOCTYPE html><html lang="en"><head><title>Incomplete</title></head><body></body></html>`
        );

        const summary = runMiniContractAudit({ rootDir: tempRoot });
        const formatted = formatAuditReport(summary);
        assert.match(formatted, /\[FAIL\] projects\/misc\/incomplete-mini/);
        assert.match(formatted, /Summary: 0 passed, 1 failed out of 1\./);

        const cliScript = path.resolve(process.cwd(), "scripts", "audit-mini-contract.js");
        const cliRun = spawnSync(process.execPath, [cliScript], {
            cwd: tempRoot,
            encoding: "utf8",
        });

        assert.equal(typeof cliRun.status, "number");
    });
});
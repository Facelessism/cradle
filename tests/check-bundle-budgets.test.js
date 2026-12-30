import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
    formatBytes,
    checkProjectBudget,
    checkAllProjectBudgets,
} from "../scripts/check-bundle-budgets.js";

function createTempProjectsRoot() {
    return fs.mkdtempSync(path.join(os.tmpdir(), "cradle-budgets-"));
}

describe("check-bundle-budgets", () => {
    it("formats byte sizes cleanly", () => {
        assert.equal(formatBytes(0), "0 B");
        assert.equal(formatBytes(512), "512 B");
        assert.equal(formatBytes(2048), "2.0 KiB");
    });

    it("passes a mini-project within per-file and total budgets", () => {
        const root = createTempProjectsRoot();
        try {
            const proj = path.join(root, "math", "tiny-app");
            fs.mkdirSync(proj, { recursive: true });
            fs.writeFileSync(path.join(proj, "index.html"), "<!doctype html><title>Hi</title>", "utf8");
            fs.writeFileSync(path.join(proj, "style.css"), "body { margin: 0; }", "utf8");
            fs.writeFileSync(path.join(proj, "script.js"), "console.log('ok');", "utf8");

            const report = checkProjectBudget(proj);
            assert.equal(report.valid, true);
            assert.equal(report.files.length, 3);
            assert.equal(report.violations.length, 0);
            assert.ok(report.totalRawBytes > 0);
            assert.ok(report.totalGzipBytes > 0);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it("flags files exceeding per-extension and project-total budgets", () => {
        const root = createTempProjectsRoot();
        try {
            const proj = path.join(root, "games", "heavy-app");
            fs.mkdirSync(proj, { recursive: true });
            fs.writeFileSync(path.join(proj, "index.html"), "x".repeat(500), "utf8");
            fs.writeFileSync(path.join(proj, "script.js"), "y".repeat(2000), "utf8");

            const report = checkProjectBudget(proj, {
                budgets: { ".html": 200, ".js": 1000, projectTotal: 1500 },
            });

            assert.equal(report.valid, false);
            assert.equal(report.violations.length, 3);
            assert.ok(report.violations.some((v) => v.includes("index.html")));
            assert.ok(report.violations.some((v) => v.includes("script.js")));
            assert.ok(report.violations.some((v) => v.includes("Project total")));
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it("supports gzip budget mode and directory-wide summary", () => {
        const root = createTempProjectsRoot();
        try {
            const good = path.join(root, "dev-tools", "small-tool");
            fs.mkdirSync(good, { recursive: true });
            fs.writeFileSync(path.join(good, "index.html"), "<!doctype html><p>ok</p>", "utf8");
            fs.writeFileSync(path.join(good, "script.js"), "const a = 'hello '.repeat(300);", "utf8");

            const rawReport = checkProjectBudget(good, {
                budgets: { ".js": 500, projectTotal: 10000 },
                useGzip: false,
            });
            const gzipReport = checkProjectBudget(good, {
                budgets: { ".js": 500, projectTotal: 10000 },
                useGzip: true,
            });

            assert.equal(rawReport.valid, false);
            assert.equal(gzipReport.valid, true);

            const summary = checkAllProjectBudgets(root, { useGzip: true });
            assert.equal(summary.checkedCount, 1);
            assert.equal(summary.passedCount, 1);
            assert.equal(summary.failedCount, 0);
            assert.equal(summary.valid, true);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });
});
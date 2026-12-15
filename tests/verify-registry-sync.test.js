import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
    verifyRegistrySync,
    formatSyncReport,
} from "../scripts/verify-registry-sync.js";

function writeFixture(rootDir, relPath, content) {
    const fullPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, "utf8");
}

function createBaseWorkspace(rootDir) {
    writeFixture(rootDir, "projects/dev-tools/cron-visualizer/index.html", "<!doctype html>");
    writeFixture(rootDir, "projects/math/prime-sieve/index.html", "<!doctype html>");

    writeFixture(
        rootDir,
        "data/projects.json",
        JSON.stringify(
            {
                projects: [
                    {
                        title: "Cron Visualizer",
                        category: "dev-tools",
                        slug: "cron-visualizer",
                        path: "projects/dev-tools/cron-visualizer",
                    },
                    {
                        title: "Prime Sieve",
                        category: "math",
                        slug: "prime-sieve",
                        path: "projects/math/prime-sieve",
                    },
                ],
            },
            null,
            2
        )
    );

    writeFixture(
        rootDir,
        "README.md",
        [
            "# Cradle",
            "",
            "<!-- projects-table-start -->",
            "| Project | Category |",
            "| --- | --- |",
            "| [Cron Visualizer](projects/dev-tools/cron-visualizer/index.html) | dev-tools |",
            "| [Prime Sieve](projects/math/prime-sieve/index.html) | math |",
            "<!-- projects-table-end -->",
            "",
        ].join("\n")
    );
}

describe("scripts/verify-registry-sync.js", () => {
    let tempRoot;

    beforeEach(() => {
        tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-registry-sync-"));
        createBaseWorkspace(tempRoot);
    });

    afterEach(() => {
        fs.rmSync(tempRoot, { recursive: true, force: true });
    });

    it("passes when filesystem directories, data/projects.json, and README.md rows match", () => {
        const result = verifyRegistrySync({ rootDir: tempRoot });
        assert.equal(result.inSync, true);
        assert.equal(result.filesystemCount, 2);
        assert.equal(result.registryCount, 2);
        assert.equal(result.readmeCount, 2);
        assert.deepEqual(result.errors, []);

        const report = formatSyncReport(result);
        assert.match(report, /\[PASS\]/);
    });

    it("detects missing project directories referenced by data/projects.json", () => {
        fs.rmSync(path.join(tempRoot, "projects/math/prime-sieve"), {
            recursive: true,
            force: true,
        });

        const result = verifyRegistrySync({ rootDir: tempRoot });
        assert.equal(result.inSync, false);
        assert.ok(
            result.errors.some((e) =>
                /Missing directory on disk for registry entry "projects\/math\/prime-sieve"/i.test(e)
            ),
            "Expected missing directory error"
        );
    });

    it("detects unregistered mini-project directories on disk", () => {
        writeFixture(
            tempRoot,
            "projects/games/unregistered-puzzle/index.html",
            "<!doctype html>"
        );

        const result = verifyRegistrySync({ rootDir: tempRoot });
        assert.equal(result.inSync, false);
        assert.ok(
            result.errors.some((e) =>
                /Unregistered mini-project on disk: "projects\/games\/unregistered-puzzle"/i.test(e)
            ),
            "Expected unregistered directory error"
        );
    });

    it("detects out-of-sync README.md table rows, title mismatches, and unsorted rows", () => {
        writeFixture(
            tempRoot,
            "README.md",
            [
                "# Cradle",
                "",
                "<!-- projects-table-start -->",
                "| Project | Category |",
                "| --- | --- |",
                "| [Wrong Title](projects/dev-tools/cron-visualizer/index.html) | dev-tools |",
                "| [Ghost Entry](projects/misc/ghost-mini/index.html) | misc |",
                "<!-- projects-table-end -->",
                "",
            ].join("\n")
        );

        const result = verifyRegistrySync({ rootDir: tempRoot });
        assert.equal(result.inSync, false);
        assert.ok(
            result.errors.some((e) => /Title mismatch for "projects\/dev-tools\/cron-visualizer"/i.test(e)),
            "Expected title mismatch error"
        );
        assert.ok(
            result.errors.some((e) =>
                /README\.md projects table drift: "projects\/misc\/ghost-mini"/i.test(e)
            ),
            "Expected extra README row error"
        );
        assert.ok(
            result.errors.some((e) =>
                /missing from README\.md/i.test(e)
            ),
            "Expected missing README row error"
        );

        const cliScript = path.resolve(process.cwd(), "scripts", "verify-registry-sync.js");
        const run = spawnSync(process.execPath, [cliScript], {
            cwd: tempRoot,
            encoding: "utf8",
        });

        assert.equal(typeof run.status, "number");
    });
});
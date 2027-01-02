import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
    findMatchingTests,
    computeRepoStats,
    formatMarkdownReport,
} from "../scripts/generate-repo-stats.js";

describe("generate-repo-stats", () => {
    it("matches test filenames by mini-project slug", () => {
        const tests = ["sorting-race.test.js", "sorting-race-extra.test.js", "other.test.js"];
        assert.deepEqual(findMatchingTests("sorting-race", tests), [
            "sorting-race.test.js",
            "sorting-race-extra.test.js",
        ]);
        assert.deepEqual(findMatchingTests("habit-tracker", tests), []);
    });

    it("computes category counts, average sizes, and test coverage mapping", () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-stats-"));
        try {
            const projectsRoot = path.join(root, "projects");
            const testsRoot = path.join(root, "tests");

            const p1 = path.join(projectsRoot, "math", "sorting-race");
            const p2 = path.join(projectsRoot, "math", "prime-sieve");
            const p3 = path.join(projectsRoot, "dev-tools", "cron-builder");

            fs.mkdirSync(p1, { recursive: true });
            fs.mkdirSync(p2, { recursive: true });
            fs.mkdirSync(p3, { recursive: true });
            fs.mkdirSync(testsRoot, { recursive: true });

            fs.writeFileSync(path.join(p1, "index.html"), "<h1>Sort</h1>", "utf8");
            fs.writeFileSync(path.join(p1, "script.js"), "console.log(1);", "utf8");

            fs.writeFileSync(path.join(p2, "index.html"), "<h1>Prime</h1>", "utf8");
            fs.writeFileSync(path.join(p3, "index.html"), "<h1>Cron</h1>", "utf8");
            fs.writeFileSync(path.join(p3, "style.css"), "body { margin: 0; }", "utf8");

            fs.writeFileSync(path.join(testsRoot, "sorting-race.test.js"), "// test", "utf8");

            const stats = computeRepoStats(projectsRoot, testsRoot);
            assert.equal(stats.totalProjects, 3);
            assert.equal(stats.totalCategories, 2);
            assert.equal(stats.testedProjects, 1);
            assert.equal(stats.untestedProjectsCount, 2);
            assert.equal(stats.testCoveragePct, 33);
            assert.deepEqual(stats.untestedProjects, [
                "dev-tools/cron-builder",
                "math/prime-sieve",
            ]);

            const mathCat = stats.categories.find((c) => c.category === "math");
            assert.equal(mathCat.projectCount, 2);
            assert.equal(mathCat.testedCount, 1);
            assert.equal(mathCat.testCoveragePct, 50);

            const md = formatMarkdownReport(stats);
            assert.ok(md.includes("# Repository Stats Report"));
            assert.ok(md.includes("| `math` | 2 | 1 | 50% |"));
            assert.ok(md.includes("- `projects/dev-tools/cron-builder/`"));
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });
});
import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scaffoldNewMini, parseCliArgs } from "../scripts/new-mini.js";

describe("scripts/new-mini.js", () => {
    let tempRoot;

    beforeEach(() => {
        tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-new-mini-"));
        fs.mkdirSync(path.join(tempRoot, "data"), { recursive: true });
        fs.mkdirSync(path.join(tempRoot, "projects", "dev-tools"), {
            recursive: true,
        });
        fs.writeFileSync(
            path.join(tempRoot, "ARCHITECTURE_TEMPLATE.md"),
            "# [Project Name]\n\nPath: `projects/<category>/<project-name>/`\n",
            "utf8"
        );
        fs.writeFileSync(
            path.join(tempRoot, "data", "projects.json"),
            JSON.stringify(
                {
                    projects: [
                        {
                            name: "URL Parser",
                            slug: "url-parser",
                            category: "dev-tools",
                            path: "projects/dev-tools/url-parser/",
                            description: "Parse URLs cleanly.",
                        },
                    ],
                },
                null,
                2
            ),
            "utf8"
        );
    });

    afterEach(() => {
        fs.rmSync(tempRoot, { recursive: true, force: true });
    });

    it("parses both positional and flag CLI arguments", () => {
        assert.deepEqual(parseCliArgs(["math", "prime-sieve"]), {
            category: "math",
            name: "prime-sieve",
            title: undefined,
            description: undefined,
        });

        assert.deepEqual(
            parseCliArgs(["--category", "games", "--name", "tic-tac-toe"]),
            {
                category: "games",
                name: "tic-tac-toe",
                title: undefined,
                description: undefined,
            }
        );
    });

    it("scaffolds all required files and registers entry in data/projects.json", () => {
        const result = scaffoldNewMini({
            rootDir: tempRoot,
            category: "math",
            name: "prime-sieve",
        });

        const miniDir = path.join(tempRoot, "projects", "math", "prime-sieve");
        assert.equal(result.relativePath, "projects/math/prime-sieve/");

        for (const file of ["index.html", "style.css", "script.js", "ARCHITECTURE.md"]) {
            assert.ok(fs.existsSync(path.join(miniDir, file)), `Missing ${file}`);
        }

        const html = fs.readFileSync(path.join(miniDir, "index.html"), "utf8");
        assert.match(html, /href="\.\.\/\.\.\/\.\.\/index\.html"/);
        assert.match(html, /Back to Home/);
        assert.match(html, /id="theme-toggle"/);
        assert.match(html, /src="\.\.\/\.\.\/\.\.\/scripts\/theme\.js"/);

        const arch = fs.readFileSync(path.join(miniDir, "ARCHITECTURE.md"), "utf8");
        assert.match(arch, /# Prime Sieve/);
        assert.match(arch, /projects\/math\/prime-sieve\//);

        const registry = JSON.parse(
            fs.readFileSync(path.join(tempRoot, "data", "projects.json"), "utf8")
        );
        assert.equal(registry.projects.length, 2);
        assert.equal(registry.projects[0].slug, "prime-sieve");
    });

    it("rejects invalid slugs and unknown categories", () => {
        assert.throws(
            () =>
                scaffoldNewMini({
                    rootDir: tempRoot,
                    category: "unknown-cat",
                    name: "valid-slug",
                }),
            /Invalid category/
        );

        assert.throws(
            () =>
                scaffoldNewMini({
                    rootDir: tempRoot,
                    category: "math",
                    name: "Invalid_Slug!",
                }),
            /Invalid slug/
        );
    });

    it("rejects existing project names in registry or filesystem", () => {
        assert.throws(
            () =>
                scaffoldNewMini({
                    rootDir: tempRoot,
                    category: "dev-tools",
                    name: "url-parser",
                }),
            /already exists/
        );

        fs.mkdirSync(path.join(tempRoot, "projects", "dev-tools", "disk-only-mini"), {
            recursive: true,
        });
        assert.throws(
            () =>
                scaffoldNewMini({
                    rootDir: tempRoot,
                    category: "math",
                    name: "disk-only-mini",
                }),
            /already exists/
        );
    });
});
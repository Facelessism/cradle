import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
    checkGoogleFontLinks,
    checkCssFontStacks,
    auditProjectFontLoading,
    validateProjectFonts,
} from "../scripts/validate-font-loading.js";

describe("validate-font-loading", () => {
    it("passes Google Fonts links with display=swap", () => {
        const html = `
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap" />
    `;
        const result = checkGoogleFontLinks(html);
        assert.equal(result.fontLinkCount, 1);
        assert.equal(result.issues.length, 0);
    });

    it("flags Google Fonts links missing display=swap or using another display mode", () => {
        const html = `
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono&display=block" />
    `;
        const result = checkGoogleFontLinks(html);
        assert.equal(result.fontLinkCount, 2);
        assert.equal(result.issues.length, 2);
        assert.equal(result.issues[0].code, "missing-display-swap");
        assert.equal(result.issues[1].code, "non-swap-display");
    });

    it("verifies fallback system font stacks in CSS font-family declarations", () => {
        const goodCss = `
      body { font-family: "Inter", system-ui, sans-serif; }
      code { font-family: "JetBrains Mono", ui-monospace, monospace; }
      button { font-family: inherit; }
    `;
        const good = checkCssFontStacks(goodCss);
        assert.equal(good.declarationCount, 3);
        assert.equal(good.issues.length, 0);

        const badCss = `body { font-family: "Inter"; }`;
        const bad = checkCssFontStacks(badCss);
        assert.equal(bad.issues.length, 1);
        assert.equal(bad.issues[0].code, "missing-fallback-font");
    });

    it("scans project directories and summarizes font-loading compliance", () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-fonts-"));
        try {
            const okDir = path.join(root, "editor", "ok-fonts");
            const badDir = path.join(root, "editor", "bad-fonts");
            fs.mkdirSync(okDir, { recursive: true });
            fs.mkdirSync(badDir, { recursive: true });

            fs.writeFileSync(
                path.join(okDir, "index.html"),
                '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter&display=swap" />',
                "utf8"
            );
            fs.writeFileSync(
                path.join(okDir, "style.css"),
                'body { font-family: "Inter", system-ui, sans-serif; }',
                "utf8"
            );

            fs.writeFileSync(
                path.join(badDir, "index.html"),
                '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter" />',
                "utf8"
            );
            fs.writeFileSync(
                path.join(badDir, "style.css"),
                'body { font-family: "Inter"; }',
                "utf8"
            );

            const summary = validateProjectFonts(root);
            assert.equal(summary.checkedCount, 2);
            assert.equal(summary.passedCount, 1);
            assert.equal(summary.failedCount, 1);
            assert.equal(summary.valid, false);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it("passes projects with no Google Fonts links as long as CSS fallbacks exist", () => {
        const res = auditProjectFontLoading(
            "<main><h1>Offline App</h1></main>",
            "body { font-family: system-ui, sans-serif; }"
        );
        assert.equal(res.valid, true);
        assert.equal(res.fontLinkCount, 0);
    });
});
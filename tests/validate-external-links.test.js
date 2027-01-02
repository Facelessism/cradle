import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
    validateExternalUrl,
    validateHtmlLinks,
    validateProjectLinks,
} from "../scripts/validate-external-links.js";

describe("validate-external-links", () => {
    it("validates external URL formatting and blocks unsafe protocols", () => {
        assert.equal(validateExternalUrl("https://example.com/docs").valid, true);
        assert.equal(validateExternalUrl("http://sub.example.org").valid, true);
        assert.equal(validateExternalUrl("mailto:team@example.com").valid, true);
        assert.equal(validateExternalUrl("javascript:alert(1)").valid, false);
        assert.equal(validateExternalUrl("https://").valid, false);
        assert.equal(validateExternalUrl("https://localhost").valid, false);
    });

    it("passes target=_blank links with both noopener and noreferrer", () => {
        const html = `
      <a href="../../../index.html">Back</a>
      <a href="https://example.com" target="_blank" rel="noopener noreferrer">Docs</a>
    `;
        const result = validateHtmlLinks(html);
        assert.equal(result.valid, true);
        assert.equal(result.anchorCount, 2);
        assert.equal(result.issues.length, 0);
    });

    it("flags target=_blank links missing rel=noopener noreferrer", () => {
        const html = `<a href="https://example.com" target="_blank" rel="noopener">Docs</a>`;
        const result = validateHtmlLinks(html);
        assert.equal(result.valid, false);
        assert.equal(result.issues.length, 1);
        assert.equal(result.issues[0].code, "missing-rel");
        assert.deepEqual(result.issues[0].missing, ["noreferrer"]);
    });

    it("ignores commented-out anchor tags", () => {
        const html = `<!-- <a href="javascript:void(0)" target="_blank">Old</a> -->`;
        const result = validateHtmlLinks(html);
        assert.equal(result.valid, true);
        assert.equal(result.anchorCount, 0);
    });

    it("scans a directory tree and reports pass/fail summary", () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-links-"));
        try {
            const okDir = path.join(tmpDir, "dev-tools", "ok");
            const badDir = path.join(tmpDir, "dev-tools", "bad");
            fs.mkdirSync(okDir, { recursive: true });
            fs.mkdirSync(badDir, { recursive: true });

            fs.writeFileSync(
                path.join(okDir, "index.html"),
                '<a href="https://example.com" target="_blank" rel="noopener noreferrer">OK</a>',
                "utf8"
            );
            fs.writeFileSync(
                path.join(badDir, "index.html"),
                '<a href="https://example.com" target="_blank">Unsafe</a>',
                "utf8"
            );

            const summary = validateProjectLinks(tmpDir);
            assert.equal(summary.checkedCount, 2);
            assert.equal(summary.passedCount, 1);
            assert.equal(summary.failedCount, 1);
            assert.equal(summary.valid, false);
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });
});
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
    extractTitle,
    isValidOgUrl,
    auditHtmlMetaTags,
    validateProjectMetaTags,
} from "../scripts/validate-meta-tags.js";

const VALID_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="Interactive demo mini-project." />
    <meta property="og:title" content="Demo Tool — Cradle" />
    <meta property="og:url" content="https://example.com/projects/dev-tools/demo/" />
    <title>Demo Tool — Cradle</title>
  </head>
  <body></body>
</html>`;

describe("validate-meta-tags", () => {
    it("extracts title and validates absolute og:url values", () => {
        assert.equal(extractTitle(VALID_HTML), "Demo Tool — Cradle");
        assert.equal(isValidOgUrl("https://example.com/path"), true);
        assert.equal(isValidOgUrl("http://example.com"), true);
        assert.equal(isValidOgUrl("/relative/path"), false);
        assert.equal(isValidOgUrl("javascript:alert(1)"), false);
    });

    it("passes HTML containing valid description, viewport, og:title, and og:url", () => {
        const res = auditHtmlMetaTags(VALID_HTML);
        assert.equal(res.valid, true);
        assert.equal(res.issues.length, 0);
    });

    it("flags missing required meta and Open Graph tags", () => {
        const res = auditHtmlMetaTags("<head><title>Only Title</title></head>");
        assert.equal(res.valid, false);
        const codes = res.issues.map((i) => i.code);
        assert.ok(codes.includes("missing-meta-description"));
        assert.ok(codes.includes("missing-meta-viewport"));
        assert.ok(codes.includes("missing-og-title"));
        assert.ok(codes.includes("missing-og-url"));
    });

    it("flags og:title mismatch and non-absolute og:url", () => {
        const html = `
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="description" content="A tool." />
        <meta property="og:title" content="Wrong Title" />
        <meta property="og:url" content="/projects/demo/" />
        <title>Expected Title</title>
      </head>
    `;
        const res = auditHtmlMetaTags(html);
        assert.equal(res.valid, false);
        const codes = res.issues.map((i) => i.code);
        assert.ok(codes.includes("og-title-mismatch"));
        assert.ok(codes.includes("invalid-og-url"));
    });

    it("scans mini-project directories and summarizes pass/fail counts", () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-meta-"));
        try {
            const okDir = path.join(root, "dev-tools", "ok");
            const badDir = path.join(root, "dev-tools", "bad");
            fs.mkdirSync(okDir, { recursive: true });
            fs.mkdirSync(badDir, { recursive: true });

            fs.writeFileSync(path.join(okDir, "index.html"), VALID_HTML, "utf8");
            fs.writeFileSync(
                path.join(badDir, "index.html"),
                "<head><title>Missing Tags</title></head>",
                "utf8"
            );

            const summary = validateProjectMetaTags(root);
            assert.equal(summary.checkedCount, 2);
            assert.equal(summary.passedCount, 1);
            assert.equal(summary.failedCount, 1);
            assert.equal(summary.valid, false);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });
});
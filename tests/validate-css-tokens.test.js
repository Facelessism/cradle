import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
    REQUIRED_BASE_TOKENS,
    extractCustomProperties,
    findUndefinedVarReferences,
    validateCssTokenText,
    validateProjectStylesheets,
} from "../scripts/validate-css-tokens.js";

const VALID_SAMPLE_CSS = `
:root {
  --bg-surface: #05070d;
  --bg-elevated: #0f1629;
  --bg-input: #090e1c;
  --border-color: rgba(148, 163, 184, 0.22);
  --text-primary: #f8fafc;
  --text-secondary: #94a3b8;
  --accent-color: #38bdf8;
}

:root[data-theme="light"] {
  --bg-surface: #f5f7fb;
  --bg-elevated: #ffffff;
  --bg-input: #f8fafc;
  --border-color: rgba(15, 23, 42, 0.14);
  --text-primary: #0f172a;
  --text-secondary: #475569;
  --accent-color: #0284c7;
}

body {
  background: var(--bg-surface);
  color: var(--text-primary);
  border-color: var(--custom-optional, #ccc);
}
`;

describe("validate-css-tokens", () => {
    it("extracts custom properties accurately", () => {
        const props = extractCustomProperties("  --bg-surface: #000;\n  --accent-color: #0af;\n");
        assert.equal(props.get("--bg-surface"), "#000");
        assert.equal(props.get("--accent-color"), "#0af");
    });

    it("passes a stylesheet with all required dark and light tokens", () => {
        const result = validateCssTokenText(VALID_SAMPLE_CSS);
        assert.equal(result.valid, true);
        assert.deepEqual(result.missingRootTokens, []);
        assert.deepEqual(result.missingLightTokens, []);
        assert.deepEqual(result.undefinedVars, []);
        assert.equal(result.errors.length, 0);
    });

    it("flags missing required :root and light-theme tokens", () => {
        const css = `
      :root { --bg-surface: #000; }
      body { color: var(--bg-surface); }
    `;
        const result = validateCssTokenText(css);
        assert.equal(result.valid, false);
        assert.equal(result.missingRootTokens.length, REQUIRED_BASE_TOKENS.length - 1);
        assert.ok(result.errors.some((e) => e.includes('Missing :root[data-theme="light"]')));
    });

    it("flags undefined var() references without fallbacks", () => {
        const css = `
      body {
        background: var(--does-not-exist);
        color: var(--has-fallback, #fff);
      }
    `;
        const undefinedRefs = findUndefinedVarReferences(css);
        assert.deepEqual(undefinedRefs, ["--does-not-exist"]);
    });

    it("scans a directory tree and summarizes pass/fail counts", () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-css-check-"));
        try {
            const goodDir = path.join(tmpDir, "math", "demo-good");
            const badDir = path.join(tmpDir, "math", "demo-bad");
            fs.mkdirSync(goodDir, { recursive: true });
            fs.mkdirSync(badDir, { recursive: true });

            fs.writeFileSync(path.join(goodDir, "style.css"), VALID_SAMPLE_CSS, "utf8");
            fs.writeFileSync(path.join(badDir, "style.css"), "body { color: var(--missing); }", "utf8");

            const summary = validateProjectStylesheets(tmpDir);
            assert.equal(summary.checkedCount, 2);
            assert.equal(summary.passedCount, 1);
            assert.equal(summary.failedCount, 1);
            assert.equal(summary.valid, false);
        } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });
});
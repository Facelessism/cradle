import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
    extractCssSelectors,
    auditUnusedCss,
    validateProjectUnusedCss,
} from "../scripts/validate-unused-css.js";

describe("validate-unused-css", () => {
    it("extracts class and ID selectors while ignoring @rules and attribute values", () => {
        const css = `
      @media (max-width: 600px) {
        .card.is-active { padding: 1rem; }
      }
      #main-app .btn-primary[data-state="hidden"]:hover { color: red; }
    `;
        const result = extractCssSelectors(css);
        assert.deepEqual(result.classes, ["btn-primary", "card", "is-active"]);
        assert.deepEqual(result.ids, ["main-app"]);
    });

    it("passes when all selectors are referenced in HTML or JS", () => {
        const css = `
      #app { margin: 0; }
      .card { padding: 1rem; }
      .is-open { display: block; }
    `;
        const html = `<main id="app"><div class="card"></div></main>`;
        const js = `document.querySelector(".card").classList.add("is-open");`;

        const res = auditUnusedCss(css, html, js);
        assert.equal(res.valid, true);
        assert.deepEqual(res.unusedClasses, []);
        assert.deepEqual(res.unusedIds, []);
    });

    it("reports unused class and ID selectors", () => {
        const css = `
      #used-id { color: white; }
      #legacy-box { display: none; }
      .used-class { padding: 8px; }
      .leftover-banner { background: red; }
    `;
        const html = `<div id="used-id" class="used-class"></div>`;
        const js = `console.log("ready");`;

        const res = auditUnusedCss(css, html, js);
        assert.equal(res.valid, false);
        assert.deepEqual(res.unusedClasses, ["leftover-banner"]);
        assert.deepEqual(res.unusedIds, ["legacy-box"]);
    });

    it("scans mini-project directories and summarizes pass/fail counts", () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-unused-css-"));
        try {
            const okDir = path.join(root, "dev-tools", "ok");
            const badDir = path.join(root, "dev-tools", "bad");
            fs.mkdirSync(okDir, { recursive: true });
            fs.mkdirSync(badDir, { recursive: true });

            fs.writeFileSync(path.join(okDir, "index.html"), '<div class="ok"></div>', "utf8");
            fs.writeFileSync(path.join(okDir, "style.css"), ".ok { color: green; }", "utf8");
            fs.writeFileSync(path.join(okDir, "script.js"), "", "utf8");

            fs.writeFileSync(path.join(badDir, "index.html"), '<div class="ok"></div>', "utf8");
            fs.writeFileSync(
                path.join(badDir, "style.css"),
                ".ok { color: green; } .dead-rule { display: none; }",
                "utf8"
            );
            fs.writeFileSync(path.join(badDir, "script.js"), "", "utf8");

            const summary = validateProjectUnusedCss(root);
            assert.equal(summary.checkedCount, 2);
            assert.equal(summary.passedCount, 1);
            assert.equal(summary.failedCount, 1);
            assert.equal(summary.valid, false);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });
});
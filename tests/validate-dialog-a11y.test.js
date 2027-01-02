import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
    detectDialogsInHtml,
    analyzeDialogBehaviorInJs,
    auditProjectDialogA11y,
    validateProjectDialogs,
} from "../scripts/validate-dialog-a11y.js";

describe("validate-dialog-a11y", () => {
    it("skips projects without modal or dialog elements", () => {
        const res = auditProjectDialogA11y("<main><h1>Hello</h1></main>", "");
        assert.equal(res.valid, true);
        assert.equal(res.dialogCount, 0);
        assert.equal(res.issues.length, 0);
    });

    it("passes an accessible custom dialog with Escape handling and focus restoration", () => {
        const html = `
      <div id="help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title" hidden>
        <h2 id="help-title">Shortcuts</h2>
      </div>
    `;
        const js = `
      let lastFocused = null;
      function openModal(el) {
        lastFocused = document.activeElement;
        el.hidden = false;
      }
      function closeModal(el) {
        el.hidden = true;
        lastFocused?.focus();
      }
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeModal(document.getElementById("help-modal"));
      });
    `;

        const res = auditProjectDialogA11y(html, js);
        assert.equal(res.valid, true);
        assert.equal(res.dialogCount, 1);
        assert.equal(res.issues.length, 0);
    });

    it("flags custom dialogs missing aria-modal, label, Escape handler, and focus restoration", () => {
        const html = `<div role="dialog"><p>Settings</p></div>`;
        const js = `function close() { el.hidden = true; }`;

        const res = auditProjectDialogA11y(html, js);
        assert.equal(res.valid, false);
        const codes = res.issues.map((i) => i.code);
        assert.ok(codes.includes("missing-dialog-label"));
        assert.ok(codes.includes("missing-aria-modal"));
        assert.ok(codes.includes("missing-escape-handler"));
        assert.ok(codes.includes("missing-focus-restoration"));
    });

    it("accepts native <dialog> using showModal() with focus restoration", () => {
        const html = `<dialog id="prefs" aria-label="Preferences"></dialog>`;
        const js = `
      let opener = null;
      function open(dlg) {
        opener = document.activeElement;
        dlg.showModal();
      }
      function close(dlg) {
        dlg.close();
        opener?.focus();
      }
    `;

        const dialogs = detectDialogsInHtml(html);
        assert.equal(dialogs.length, 1);
        assert.equal(dialogs[0].isNativeDialog, true);

        const analysis = analyzeDialogBehaviorInJs(js);
        assert.equal(analysis.hasShowModal, true);
        assert.equal(analysis.hasFocusRestoration, true);

        const res = auditProjectDialogA11y(html, js);
        assert.equal(res.valid, true);
    });

    it("scans project directories and summarizes dialog audit results", () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-dialog-a11y-"));
        try {
            const okProj = path.join(root, "dev-tools", "ok-modal");
            const badProj = path.join(root, "dev-tools", "bad-modal");
            fs.mkdirSync(okProj, { recursive: true });
            fs.mkdirSync(badProj, { recursive: true });

            fs.writeFileSync(
                path.join(okProj, "index.html"),
                '<dialog aria-label="Info"></dialog>',
                "utf8"
            );
            fs.writeFileSync(
                path.join(okProj, "script.js"),
                "const prev = document.activeElement; dlg.showModal(); prev.focus();",
                "utf8"
            );

            fs.writeFileSync(
                path.join(badProj, "index.html"),
                '<div role="dialog"></div>',
                "utf8"
            );
            fs.writeFileSync(path.join(badProj, "script.js"), "// no handlers", "utf8");

            const summary = validateProjectDialogs(root);
            assert.equal(summary.checkedCount, 2);
            assert.equal(summary.dialogProjectsCount, 2);
            assert.equal(summary.passedCount, 1);
            assert.equal(summary.failedCount, 1);
            assert.equal(summary.valid, false);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });
});
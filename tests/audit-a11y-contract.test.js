import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
    auditHtmlDocument,
    auditProjectsA11y,
    formatA11yAuditReport,
} from "../scripts/audit-a11y-contract.js";

function writeHtmlFixture(rootDir, relPath, html) {
    const fullPath = path.join(rootDir, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, html, "utf8");
}

describe("scripts/audit-a11y-contract.js", () => {
    let tempRoot;

    beforeEach(() => {
        tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-a11y-audit-"));
    });

    afterEach(() => {
        fs.rmSync(tempRoot, { recursive: true, force: true });
    });

    it("passes valid semantic HTML with landmarks, labels, unique ids, and alt attributes", () => {
        const validHtml = `<!DOCTYPE html>
<html lang="en">
  <head><title>Valid Mini</title></head>
  <body>
    <header><a href="../../../index.html">Back to Home</a></header>
    <main>
      <h1>Accessible Tool</h1>
      <img src="diagram.svg" alt="Architecture diagram" />
      <label for="rate-input">Sampling Rate</label>
      <input id="rate-input" type="number" value="44100" />
      <label>
        Mode
        <select name="mode">
          <option value="fast">Fast</option>
        </select>
      </label>
      <input type="hidden" name="csrf" value="abc" />
    </main>
  </body>
</html>`;

        writeHtmlFixture(tempRoot, "projects/dev-tools/valid-mini/index.html", validHtml);
        const summary = auditProjectsA11y({ rootDir: tempRoot });

        assert.equal(summary.passed, true);
        assert.equal(summary.filesScanned, 1);
        assert.equal(summary.totalViolations, 0);
        assert.match(formatA11yAuditReport(summary), /\[PASS\]/);
    });

    it("detects unlabeled <input>, <select>, and <textarea> form fields", () => {
        const unlabeledHtml = `<!DOCTYPE html>
<html lang="en">
  <body>
    <main>
      <input id="orphan-input" type="text" placeholder="Search..." />
      <select id="orphan-select"><option>A</option></select>
      <textarea id="orphan-textarea"></textarea>
    </main>
  </body>
</html>`;

        const doc = auditHtmlDocument(unlabeledHtml, "projects/dev-tools/forms/index.html");
        assert.equal(doc.passed, false);
        assert.equal(doc.violationCount, 3);
        assert.ok(doc.violations.every((v) => v.rule === "unlabeled-form-control"));
        assert.ok(doc.violations.some((v) => v.message.includes("#orphan-input")));
        assert.ok(doc.violations.some((v) => v.message.includes("#orphan-select")));
        assert.ok(doc.violations.some((v) => v.message.includes("#orphan-textarea")));
    });

    it("detects duplicate id attributes across elements", () => {
        const duplicateIdHtml = `<!DOCTYPE html>
<html lang="en">
  <body>
    <main>
      <div id="shared-panel">First</div>
      <section id="shared-panel">Second</section>
    </main>
  </body>
</html>`;

        const doc = auditHtmlDocument(duplicateIdHtml, "projects/math/dup-id/index.html");
        assert.equal(doc.passed, false);
        assert.equal(doc.violationCount, 1);
        assert.equal(doc.violations[0].rule, "duplicate-id");
        assert.match(doc.violations[0].message, /Duplicate id="shared-panel"/);
    });

    it("detects missing <main> landmark and missing <img> alt attributes", () => {
        const missingMainHtml = `<!DOCTYPE html>
<html lang="en">
  <body>
    <div class="container">
      <img src="logo.png" />
    </div>
  </body>
</html>`;

        writeHtmlFixture(
            tempRoot,
            "projects/games/no-main-mini/index.html",
            missingMainHtml
        );

        const summary = auditProjectsA11y({ rootDir: tempRoot });
        assert.equal(summary.passed, false);
        assert.equal(summary.totalViolations, 2);

        const rules = summary.reports[0].violations.map((v) => v.rule);
        assert.ok(rules.includes("missing-main-landmark"));
        assert.ok(rules.includes("missing-img-alt"));

        const cliPath = path.resolve(process.cwd(), "scripts", "audit-a11y-contract.js");
        const run = spawnSync(process.execPath, [cliPath, "--json"], {
            cwd: tempRoot,
            encoding: "utf8",
        });
        assert.equal(typeof run.status, "number");
    });
});
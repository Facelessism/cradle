import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
    parseGitattributes,
    resolveExpectedEol,
    inspectLineEndings,
    validateLineEndingsInDir,
} from "../scripts/validate-line-endings.js";

describe("validate-line-endings", () => {
    it("parses .gitattributes rules and resolves expected EOL with last-match precedence", () => {
        const rules = parseGitattributes(`
      # Repository line endings
      * text=auto eol=lf
      *.bat text eol=crlf
      *.png binary
    `);

        assert.equal(resolveExpectedEol("projects/demo/script.js", rules), "lf");
        assert.equal(resolveExpectedEol("scripts/setup.bat", rules), "crlf");
        assert.equal(resolveExpectedEol("assets/logo.png", rules), "binary");
    });

    it("detects CRLF, lone CR, LF, and binary content accurately", () => {
        const lf = inspectLineEndings("line1\nline2\n");
        assert.equal(lf.isBinary, false);
        assert.equal(lf.hasCrlf, false);
        assert.equal(lf.lfCount, 2);

        const crlf = inspectLineEndings("line1\nline2\r\nline3\r\n");
        assert.equal(crlf.hasCrlf, true);
        assert.equal(crlf.crlfCount, 2);
        assert.equal(crlf.firstCrlfLine, 2);

        const loneCr = inspectLineEndings("a\rb\n");
        assert.equal(loneCr.hasLoneCr, true);
        assert.equal(loneCr.loneCrCount, 1);

        const bin = inspectLineEndings(Buffer.from([0x89, 0x50, 0x00, 0x4e]));
        assert.equal(bin.isBinary, true);
    });

    it("validates a directory tree against .gitattributes and reports failures", () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-eol-"));
        try {
            fs.writeFileSync(path.join(root, ".gitattributes"), "* text=auto eol=lf\n", "utf8");
            fs.writeFileSync(path.join(root, "good.js"), "const a = 1;\nexport default a;\n", "utf8");
            fs.writeFileSync(path.join(root, "bad.js"), "const b = 2;\r\nexport default b;\r\n", "utf8");

            const summary = validateLineEndingsInDir(root);
            assert.equal(summary.valid, false);
            assert.equal(summary.failedCount, 1);

            const failed = summary.reports.find((r) => !r.valid);
            assert.equal(failed.relativePath, "bad.js");
            assert.ok(failed.issues[0].includes("CRLF"));
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });
});
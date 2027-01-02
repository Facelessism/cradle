import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REQUIRED_REL_TOKENS = Object.freeze(["noopener", "noreferrer"]);

export function stripHtmlComments(htmlText) {
    return String(htmlText || "").replace(/<!--[\s\S]*?-->/g, "");
}

export function parseAttributes(attrString) {
    const attrs = {};
    const attrRegex = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let match;
    while ((match = attrRegex.exec(attrString)) !== null) {
        const key = match[1].toLowerCase();
        const value = match[2] ?? match[3] ?? match[4] ?? "";
        attrs[key] = value.trim();
    }
    return attrs;
}

export function extractAnchorTags(htmlText) {
    const cleaned = stripHtmlComments(htmlText);
    const anchorRegex = /<a\b([^>]*)>/gi;
    const anchors = [];
    let match;
    while ((match = anchorRegex.exec(cleaned)) !== null) {
        const index = match.index;
        const line = cleaned.slice(0, index).split("\n").length;
        anchors.push({
            line,
            raw: match[0],
            attrs: parseAttributes(match[1]),
        });
    }
    return anchors;
}

export function isExternalHref(href) {
    if (!href) return false;
    return /^(https?:|\/\/)/i.test(href) || /^[a-z][a-z0-9+.-]*:/i.test(href);
}

export function validateExternalUrl(href) {
    const value = String(href || "").trim();
    if (!value) {
        return { valid: false, reason: "Empty href attribute." };
    }
    if (/^(javascript|vbscript|data):/i.test(value)) {
        return { valid: false, reason: `Unsafe URL protocol in "${value}".` };
    }
    if (/^(mailto|tel):/i.test(value)) {
        return { valid: true, reason: null };
    }
    if (/^\/\//.test(value)) {
        try {
            new URL(`https:${value}`);
            return { valid: true, reason: null };
        } catch {
            return { valid: false, reason: `Malformed protocol-relative URL "${value}".` };
        }
    }
    if (/^https?:/i.test(value)) {
        try {
            const parsed = new URL(value);
            if (!parsed.hostname || !parsed.hostname.includes(".")) {
                return { valid: false, reason: `Invalid or incomplete hostname in "${value}".` };
            }
            return { valid: true, reason: null };
        } catch {
            return { valid: false, reason: `Malformed URL "${value}".` };
        }
    }
    return { valid: true, reason: null };
}

export function validateHtmlLinks(htmlText, options = {}) {
    const requiredRel = options.requiredRel || REQUIRED_REL_TOKENS;
    const anchors = extractAnchorTags(htmlText);
    const issues = [];

    for (const anchor of anchors) {
        const { href = "", target = "", rel = "" } = anchor.attrs;
        const isBlankTarget = target.toLowerCase() === "_blank";
        const external = isExternalHref(href);

        if (external) {
            const urlCheck = validateExternalUrl(href);
            if (!urlCheck.valid) {
                issues.push({
                    line: anchor.line,
                    code: "invalid-url",
                    href,
                    message: `Line ${anchor.line}: ${urlCheck.reason}`,
                });
            }
        }

        if (isBlankTarget) {
            const relTokens = new Set(
                rel
                    .toLowerCase()
                    .split(/\s+/)
                    .filter(Boolean)
            );
            const missing = requiredRel.filter((token) => !relTokens.has(token));
            if (missing.length > 0) {
                issues.push({
                    line: anchor.line,
                    code: "missing-rel",
                    href,
                    missing,
                    message: `Line ${anchor.line}: target="_blank" link ("${href || "empty"}") is missing rel="${missing.join(" ")}".`,
                });
            }
        }
    }

    return {
        valid: issues.length === 0,
        anchorCount: anchors.length,
        issues,
    };
}

export function collectHtmlFiles(rootDir) {
    const results = [];
    if (!fs.existsSync(rootDir)) return results;

    function walk(dir) {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                walk(fullPath);
            } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) {
                results.push(fullPath);
            }
        }
    }

    walk(rootDir);
    return results.sort();
}

export function validateProjectLinks(targetDir, options = {}) {
    const files = collectHtmlFiles(targetDir);
    const reports = files.map((filePath) => {
        const html = fs.readFileSync(filePath, "utf8");
        return {
            filePath,
            ...validateHtmlLinks(html, options),
        };
    });

    const failedCount = reports.filter((r) => !r.valid).length;
    return {
        checkedCount: reports.length,
        passedCount: reports.length - failedCount,
        failedCount,
        valid: failedCount === 0,
        reports,
    };
}

function runCli() {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const repoRoot = path.resolve(__dirname, "..");
    const targetDir = process.argv[2]
        ? path.resolve(process.cwd(), process.argv[2])
        : path.join(repoRoot, "projects");

    const summary = validateProjectLinks(targetDir);

    if (summary.checkedCount === 0) {
        console.log(`No HTML files found under ${targetDir}.`);
        process.exit(0);
    }

    for (const report of summary.reports) {
        const rel = path.relative(repoRoot, report.filePath);
        if (report.valid) {
            console.log(`PASS  ${rel} (${report.anchorCount} link(s))`);
        } else {
            console.error(`FAIL  ${rel}`);
            for (const issue of report.issues) {
                console.error(`  - ${issue.message}`);
            }
        }
    }

    console.log(
        `\nChecked ${summary.checkedCount} HTML file(s): ${summary.passedCount} passed, ${summary.failedCount} failed.`
    );

    if (!summary.valid) {
        process.exit(1);
    }
}

const isMain =
    process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    runCli();
}
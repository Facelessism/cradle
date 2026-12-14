#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, "..");

function stripCommentsAndScripts(html) {
    return html
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<script\b[\s\S]*?<\/script>/gi, "")
        .replace(/<style\b[\s\S]*?<\/style>/gi, "");
}

function parseAttributes(tagContent) {
    const attrs = new Map();
    const attrRegex =
        /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

    let match;
    while ((match = attrRegex.exec(tagContent)) !== null) {
        const name = match[1].toLowerCase();
        const value =
            match[2] !== undefined
                ? match[2]
                : match[3] !== undefined
                    ? match[3]
                    : match[4] !== undefined
                        ? match[4]
                        : "";
        attrs.set(name, value);
    }
    return attrs;
}

function getLineNumber(source, index) {
    let line = 1;
    for (let i = 0; i < index && i < source.length; i += 1) {
        if (source.charCodeAt(i) === 10) {
            line += 1;
        }
    }
    return line;
}

export function discoverProjectHtmlFiles(rootDir = DEFAULT_ROOT) {
    const projectsDir = path.join(rootDir, "projects");
    if (!fs.existsSync(projectsDir)) {
        return [];
    }

    const results = [];
    const categories = fs
        .readdirSync(projectsDir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort();

    for (const category of categories) {
        const categoryDir = path.join(projectsDir, category);
        const slugs = fs
            .readdirSync(categoryDir, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name)
            .sort();

        for (const slug of slugs) {
            const slugDir = path.join(categoryDir, slug);
            const files = fs
                .readdirSync(slugDir, { withFileTypes: true })
                .filter((entry) => entry.isFile() && /\.html?$/i.test(entry.name))
                .map((entry) => entry.name)
                .sort();

            for (const fileName of files) {
                const absolutePath = path.join(slugDir, fileName);
                results.push({
                    category,
                    slug,
                    miniPath: `projects/${category}/${slug}`,
                    relativePath: `projects/${category}/${slug}/${fileName}`,
                    absolutePath,
                });
            }
        }
    }

    return results;
}

export function auditHtmlDocument(htmlContent, relativePath = "index.html") {
    const violations = [];
    const sanitized = stripCommentsAndScripts(String(htmlContent || ""));

    if (!/<main\b[^>]*>/i.test(sanitized)) {
        violations.push({
            rule: "missing-main-landmark",
            line: 1,
            message: `Missing <main> landmark element in "${relativePath}".`,
        });
    }

    const htmlTagMatch = sanitized.match(/<html\b([^>]*)>/i);
    if (htmlTagMatch) {
        const htmlAttrs = parseAttributes(htmlTagMatch[1]);
        const langVal = (htmlAttrs.get("lang") || "").trim();
        if (!langVal) {
            violations.push({
                rule: "missing-html-lang",
                line: getLineNumber(sanitized, htmlTagMatch.index),
                message: `Root <html> element in "${relativePath}" is missing a non-empty lang attribute.`,
            });
        }
    }

    const explicitLabelTargets = new Set();
    const labelForRegex = /<label\b([^>]*)>/gi;
    let labelMatch;
    while ((labelMatch = labelForRegex.exec(sanitized)) !== null) {
        const attrs = parseAttributes(labelMatch[1]);
        const forId = (attrs.get("for") || "").trim();
        if (forId) {
            explicitLabelTargets.add(forId);
        }
    }

    const wrappedControlRanges = [];
    const wrappedLabelRegex = /<label\b[^>]*>[\s\S]*?<\/label>/gi;
    let wrappedMatch;
    while ((wrappedMatch = wrappedLabelRegex.exec(sanitized)) !== null) {
        wrappedControlRanges.push([
            wrappedMatch.index,
            wrappedMatch.index + wrappedMatch[0].length,
        ]);
    }

    const isInsideLabel = (index) =>
        wrappedControlRanges.some(([start, end]) => index >= start && index <= end);

    const seenIds = new Map();
    const tagRegex = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g;
    let tagMatch;

    while ((tagMatch = tagRegex.exec(sanitized)) !== null) {
        const tagName = tagMatch[1].toLowerCase();
        const rawAttrs = tagMatch[2];
        const attrs = parseAttributes(rawAttrs);
        const line = getLineNumber(sanitized, tagMatch.index);

        if (attrs.has("id")) {
            const idVal = attrs.get("id").trim();
            if (idVal) {
                if (seenIds.has(idVal)) {
                    violations.push({
                        rule: "duplicate-id",
                        line,
                        message: `Duplicate id="${idVal}" found (first declared on line ${seenIds.get(idVal)}).`,
                    });
                } else {
                    seenIds.set(idVal, line);
                }
            }
        }

        if (tagName === "img") {
            if (!attrs.has("alt")) {
                const src = attrs.get("src") || "(inline)";
                violations.push({
                    rule: "missing-img-alt",
                    line,
                    message: `<img> tag (src="${src}") is missing an alt attribute.`,
                });
            }
        }

        if (tagName === "input" || tagName === "select" || tagName === "textarea") {
            const inputType = (attrs.get("type") || "text").toLowerCase();
            const nonLabelledTypes = new Set(["hidden", "submit", "reset", "button", "image"]);
            if (tagName === "input" && nonLabelledTypes.has(inputType)) {
                continue;
            }

            const controlId = (attrs.get("id") || "").trim();
            const ariaLabel = (attrs.get("aria-label") || "").trim();
            const ariaLabelledBy = (attrs.get("aria-labelledby") || "").trim();
            const titleAttr = (attrs.get("title") || "").trim();

            const hasExplicitLabel = Boolean(controlId && explicitLabelTargets.has(controlId));
            const hasImplicitLabel = isInsideLabel(tagMatch.index);
            const hasAriaName = Boolean(ariaLabel || ariaLabelledBy || titleAttr);

            if (!hasExplicitLabel && !hasImplicitLabel && !hasAriaName) {
                const identifier = controlId ? `#${controlId}` : `<${tagName}>`;
                violations.push({
                    rule: "unlabeled-form-control",
                    line,
                    message: `Form control ${identifier} lacks an associated <label>, aria-label, or aria-labelledby.`,
                });
            }
        }
    }

    return {
        file: relativePath,
        passed: violations.length === 0,
        violationCount: violations.length,
        violations,
    };
}

export function auditProjectsA11y(options = {}) {
    const rootDir = options.rootDir || DEFAULT_ROOT;
    const htmlFiles = discoverProjectHtmlFiles(rootDir);
    const reports = [];
    let totalViolations = 0;

    for (const entry of htmlFiles) {
        const content = fs.readFileSync(entry.absolutePath, "utf8");
        const docReport = auditHtmlDocument(content, entry.relativePath);
        totalViolations += docReport.violationCount;
        reports.push({
            category: entry.category,
            slug: entry.slug,
            miniPath: entry.miniPath,
            ...docReport,
        });
    }

    return {
        rootDir,
        passed: totalViolations === 0,
        filesScanned: reports.length,
        totalViolations,
        reports,
    };
}

export function formatA11yAuditReport(summary) {
    const lines = [];
    lines.push("Cradle Accessibility & Semantic HTML Contract Audit");
    lines.push("=".repeat(58));
    lines.push(`HTML files scanned: ${summary.filesScanned}`);
    lines.push(`Total violations  : ${summary.totalViolations}`);
    lines.push("-".repeat(58));

    for (const rep of summary.reports) {
        if (rep.passed) {
            lines.push(`[PASS] ${rep.file}`);
        } else {
            lines.push(`[FAIL] ${rep.file} (${rep.violationCount} violation(s))`);
            for (const v of rep.violations) {
                lines.push(`  - Line ${v.line} [${v.rule}]: ${v.message}`);
            }
        }
    }

    return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    const jsonMode = process.argv.includes("--json");
    const summary = auditProjectsA11y({ rootDir: DEFAULT_ROOT });

    if (jsonMode) {
        console.log(JSON.stringify(summary, null, 2));
    } else {
        console.log(formatA11yAuditReport(summary));
    }

    if (!summary.passed) {
        process.exit(1);
    }
}
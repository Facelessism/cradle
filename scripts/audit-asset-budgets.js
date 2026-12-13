#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, "..");

export const DEFAULT_MAX_FILE_BYTES = 100 * 1024;
export const DEFAULT_MAX_MINI_BYTES = 250 * 1024;

const EXTERNAL_SCHEME_REGEX = /^(?:https?:)?\/\//i;
const IGNORED_REF_PREFIXES = ["data:", "blob:", "mailto:", "tel:", "javascript:", "#"];

function isIgnoredReference(ref) {
    const trimmed = String(ref || "").trim();
    if (!trimmed) return true;
    const lower = trimmed.toLowerCase();
    return IGNORED_REF_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function stripQueryAndFragment(ref) {
    return String(ref || "")
        .split("#")[0]
        .split("?")[0]
        .trim();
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

function walkFilesRecursively(dirPath) {
    if (!fs.existsSync(dirPath)) {
        return [];
    }
    const results = [];
    const entries = fs
        .readdirSync(dirPath, { withFileTypes: true })
        .sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
            results.push(...walkFilesRecursively(fullPath));
        } else if (entry.isFile()) {
            results.push(fullPath);
        }
    }
    return results;
}

export function discoverMiniDirectories(rootDir = DEFAULT_ROOT) {
    const projectsDir = path.join(rootDir, "projects");
    if (!fs.existsSync(projectsDir)) {
        return [];
    }

    const minis = [];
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
            minis.push({
                category,
                slug,
                miniPath: `projects/${category}/${slug}`, absoluteDir: path.join(categoryDir, slug),
            });
        }
    } return minis;
} export function extractHtmlAssetReferences(htmlContent) { const cleaned = String(htmlContent \vert{}\vert{} "").replace(/<!--[\s\S]*?-->/g, ""); const refs = []; const attrRegex = /<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?\b(src\vert{}href)\s*=\s*(?:"([^"]*)"\vert{}'([^']*)')/gi; let match; while ((match = attrRegex.exec(cleaned)) !== null) { const tag = match[1].toLowerCase(); const attr = match[2].toLowerCase(); const url = (match[3] !== undefined ? match[3] : match[4]\vert{ }\vert{ } "").trim(); const line = getLineNumber(cleaned, match.index); if (tag === "a" && attr === "href" && EXTERNAL_SCHEME_REGEX.test(url)) { continue; } refs.push({ tag, attr, url, line, }); } return refs; } export function extractCssExternalImports(cssContent) { const cleaned = String(cssContent \vert{}\vert{} "").replace(/\/\*[\s\S]*?\*\//g, ""); const imports = []; const importRegex = /@import\s+(?:url\(\s*(?:"([^"]*)"\vert{}'([^']*)'\vert{}([^)\s]+))\s*\)\vert{}"([^"]*)"\vert{}'([^']*)')/gi; let match; while ((match = importRegex.exec(cleaned)) !== null) { const target = (match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5] ?? "").trim(); const line = getLineNumber(cleaned, match.index); imports.push({ url: target, line, }); } return imports; } export function auditMiniAssetBudgets(miniEntry, options = {}) {
    const rootDir = options.rootDir \vert{ }\vert{ } DEFAULT_ROOT; const maxFileBytes = Math.max(1024, Number(options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES)); const maxMiniBytes = Math.max(maxFileBytes, Number(options.maxMiniBytes ?? DEFAULT_MAX_MINI_BYTES)); const violations = []; const files = walkFilesRecursively(miniEntry.absoluteDir); let totalBytes = 0; for (const absFile of files) {
        const relFile = path.relative(rootDir, absFile).replace(/\\/g, "/"); const stat = fs.statSync(absFile); totalBytes += stat.size; if (stat.size > maxFileBytes) {
            violations.push({
                rule: "file-size-budget-exceeded", file: relFile, line: 1, message: `File "${relFile}" is ${stat.size.toLocaleString()} bytes, exceeding the${maxFileBytes.toLocaleString()}-byte single-file budget.`,
            });
        }

        if (/\.html?$/i.test(absFile)) {
            const html = fs.readFileSync(absFile, "utf8");
            const refs = extractHtmlAssetReferences(html);

            for (const ref of refs) {
                if (isIgnoredReference(ref.url)) {
                    continue;
                }

                if (EXTERNAL_SCHEME_REGEX.test(ref.url)) {
                    violations.push({
                        rule: "external-runtime-dependency",
                        file: relFile,
                        line: ref.line,
                        message: `External third-party dependency disallowed in <${ref.tag} ${ref.attr}="${ref.url}">.`,
                    });
                    continue;
                }

                const cleanRel = stripQueryAndFragment(ref.url);
                if (!cleanRel) continue;

                const resolvedTarget = cleanRel.startsWith("/")
                    ? path.join(rootDir, cleanRel.slice(1))
                    : path.resolve(path.dirname(absFile), cleanRel);

                if (!fs.existsSync(resolvedTarget)) {
                    violations.push({
                        rule: "broken-local-asset-path",
                        file: relFile,
                        line: ref.line,
                        message: `Unresolved local reference ${ref.attr}="${ref.url}" in "${relFile}".`,
                    });
                }
            }
        } else if (/\.css$/i.test(absFile)) {
            const css = fs.readFileSync(absFile, "utf8");
            const cssImports = extractCssExternalImports(css);

            for (const imp of cssImports) {
                if (EXTERNAL_SCHEME_REGEX.test(imp.url)) {
                    violations.push({
                        rule: "external-runtime-dependency",
                        file: relFile,
                        line: imp.line,
                        message: `External stylesheet @import "${imp.url}" is disallowed in zero-dependency mode.`,
                    });
                } else if (!isIgnoredReference(imp.url)) {
                    const cleanRel = stripQueryAndFragment(imp.url);
                    const resolvedCss = path.resolve(path.dirname(absFile), cleanRel);
                    if (!fs.existsSync(resolvedCss)) {
                        violations.push({
                            rule: "broken-local-asset-path",
                            file: relFile,
                            line: imp.line,
                            message: `Unresolved local CSS @import "${imp.url}" in "${relFile}".`,
                        });
                    }
                }
            }
        }
    } if (totalBytes > maxMiniBytes) {
        violations.push({
            rule: "mini-bundle-budget-exceeded", file: miniEntry.miniPath, line: 1, message: `Mini "${miniEntry.miniPath}" total size (${totalBytes.toLocaleString()} bytes) exceeds${maxMiniBytes.toLocaleString()} bytes.`,
        });
    }

    return {
        category: miniEntry.category,
        slug: miniEntry.slug,
        miniPath: miniEntry.miniPath,
        fileCount: files.length,
        totalBytes,
        passed: violations.length === 0,
        violationCount: violations.length,
        violations,
    };
}

export function auditProjectsAssetBudgets(options = {}) {
    const rootDir = options.rootDir || DEFAULT_ROOT;
    const minis = discoverMiniDirectories(rootDir);
    const reports = [];
    let totalViolations = 0;

    for (const mini of minis) {
        const rep = auditMiniAssetBudgets(mini, {
            ...options,
            rootDir,
        });
        totalViolations += rep.violationCount;
        reports.push(rep);
    }

    return {
        rootDir,
        passed: totalViolations === 0,
        minisAudited: reports.length,
        totalViolations,
        reports,
    };
}

export function formatAssetBudgetReport(summary) {
    const lines = [];
    lines.push("Cradle Asset Budget & Zero-Dependency Audit");
    lines.push("=".repeat(58));
    lines.push(`Minis audited    : ${summary.minisAudited}`);
    lines.push(`Total violations : ${summary.totalViolations}`);
    lines.push("-".repeat(58));

    for (const rep of summary.reports) {
        const kb = (rep.totalBytes / 1024).toFixed(1);
        if (rep.passed) {
            lines.push(`[PASS] ${rep.miniPath} (${rep.fileCount} files, ${kb} KB)`);
        } else {
            lines.push(`[FAIL] ${rep.miniPath} (${rep.violationCount} violation(s),${kb} KB)`);
            for (const v of rep.violations) {
                lines.push(`  - ${v.file}:${v.line} [${v.rule}]:${v.message}`);
            }
        }
    }

    return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    const jsonFlag = process.argv.includes("--json");
    const summary = auditProjectsAssetBudgets({ rootDir: DEFAULT_ROOT });

    if (jsonFlag) {
        console.log(JSON.stringify(summary, null, 2));
    } else {
        console.log(formatAssetBudgetReport(summary));
    }

    if (!summary.passed) {
        process.exit(1);
    }
}
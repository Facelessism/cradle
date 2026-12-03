#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, "..");

const ALLOWED_GLOBAL_STORAGE_KEYS = new Set([
    "theme",
    "cradle-theme",
    "cradle:theme",
]);

function collectFilesRecursive(dirPath, extensions) {
    const results = [];
    if (!fs.existsSync(dirPath)) return results;

    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
            results.push(...collectFilesRecursive(fullPath, extensions));
        } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (extensions.has(ext)) {
                results.push(fullPath);
            }
        }
    }
    return results;
}

export function discoverMinis(rootDir = DEFAULT_ROOT) {
    const projectsDir = path.join(rootDir, "projects");
    if (!fs.existsSync(projectsDir)) {
        return [];
    }

    const minis = [];
    const categories = fs
        .readdirSync(projectsDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort();

    for (const category of categories) {
        const categoryPath = path.join(projectsDir, category);
        const slugs = fs
            .readdirSync(categoryPath, { withFileTypes: true })
            .filter((d) => d.isDirectory())
            .map((d) => d.name)
            .sort();

        for (const slug of slugs) {
            minis.push({
                category,
                slug,
                relativePath: `projects/${category}/${slug}`,
                fullPath: path.join(categoryPath, slug),
            });
        }
    }

    return minis;
}

function findUnnamespacedStorageKeys(jsContent, slug) {
    const violations = [];
    const expectedPrefix = `cradle:${slug}:`;

    const resolvedVars = new Map();
    const constPattern = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(["'`])([^"'`$]+)\2/g;
    let varMatch;
    while ((varMatch = constPattern.exec(jsContent)) !== null) {
        resolvedVars.set(varMatch[1], varMatch[3]);
    }

    const templateConstPattern =
        /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*`([^`]+)`/g;
    let tplMatch;
    while ((tplMatch = templateConstPattern.exec(jsContent)) !== null) {
        const varName = tplMatch[1];
        const rawTpl = tplMatch[2];
        const interpolated = rawTpl.replace(/\$\{([A-Za-z_$][\w$]*)\}/g, (_, ref) =>
            resolvedVars.has(ref) ? resolvedVars.get(ref) : `\${${ref}}`
        );
        resolvedVars.set(varName, interpolated);
    }

    const setItemPattern =
        /\b(?:window\.)?localStorage\.setItem\s*\(\s*(?:(["'])([^"']+)\1|`([^`$]+)`|([A-Za-z_$][\w$]*))/g;

    let callMatch;
    while ((callMatch = setItemPattern.exec(jsContent)) !== null) {
        const literalKey = callMatch[2] ?? callMatch[3] ?? null;
        const identifierName = callMatch[4] ?? null;

        if (literalKey !== null) {
            if (
                !literalKey.startsWith(expectedPrefix) &&
                !ALLOWED_GLOBAL_STORAGE_KEYS.has(literalKey)
            ) {
                violations.push(
                    `Un-namespaced localStorage.setItem("${literalKey}"): expected key prefixed with "${expectedPrefix}".`
                );
            }
            continue;
        }

        if (identifierName !== null && resolvedVars.has(identifierName)) {
            const resolvedKey = resolvedVars.get(identifierName);
            if (
                !resolvedKey.startsWith(expectedPrefix) &&
                !ALLOWED_GLOBAL_STORAGE_KEYS.has(resolvedKey)
            ) {
                violations.push(
                    `Un-namespaced localStorage.setItem(${identifierName} -> "${resolvedKey}"): expected key prefixed with "${expectedPrefix}".`
                );
            }
        }
    }

    return violations;
}

export function auditSingleMini(mini) {
    const errors = [];
    const warnings = [];

    const indexPath = path.join(mini.fullPath, "index.html");
    const archPath = path.join(mini.fullPath, "ARCHITECTURE.md");

    if (!fs.existsSync(indexPath)) {
        errors.push("Missing required entrypoint file: index.html");
    } else {
        const html = fs.readFileSync(indexPath, "utf8");
        if (!/<html[^>]*\blang\s*=/i.test(html)) {
            warnings.push("index.html is missing a lang attribute on <html>.");
        }
        if (!/<title>[\s\S]*?<\/title>/i.test(html)) {
            errors.push("index.html is missing a <title> element.");
        }
        if (!/href\s*=\s*["'](?:\.\.\/){3}index\.html["']/i.test(html)) {
            errors.push(
                'index.html is missing a relative Back-to-Home link (href="../../../index.html").'
            );
        }
    }

    if (!fs.existsSync(archPath)) {
        errors.push("Missing required documentation file: ARCHITECTURE.md");
    } else {
        const archContent = fs.readFileSync(archPath, "utf8").trim();
        if (archContent.length < 40) {
            errors.push("ARCHITECTURE.md is empty or too brief to document the mini.");
        }
    }

    const jsFiles = collectFilesRecursive(mini.fullPath, new Set([".js", ".mjs"]));
    for (const jsFile of jsFiles) {
        const content = fs.readFileSync(jsFile, "utf8");
        const relJs = path.relative(mini.fullPath, jsFile);
        const storageIssues = findUnnamespacedStorageKeys(content, mini.slug);
        for (const issue of storageIssues) {
            errors.push(`${relJs}: ${issue}`);
        }
    }

    return {
        category: mini.category,
        slug: mini.slug,
        relativePath: mini.relativePath,
        compliant: errors.length === 0,
        errors,
        warnings,
    };
}

export function runMiniContractAudit(options = {}) {
    const rootDir = options.rootDir || DEFAULT_ROOT;
    const minis = discoverMinis(rootDir);
    const reports = minis.map((mini) => auditSingleMini(mini));

    const passedCount = reports.filter((r) => r.compliant).length;
    const failedCount = reports.length - passedCount;

    return {
        rootDir,
        totalMinis: reports.length,
        passedCount,
        failedCount,
        passed: failedCount === 0,
        reports,
    };
}

export function formatAuditReport(summary) {
    const lines = [];
    lines.push(`Cradle Mini-Contract & Storage Audit (${summary.totalMinis} mini(s) scanned)`);
    lines.push("=".repeat(64));

    for (const report of summary.reports) {
        const statusTag = report.compliant ? "[PASS]" : "[FAIL]";
        lines.push(`${statusTag} ${report.relativePath}`);

        for (const err of report.errors) {
            lines.push(`  - ERROR: ${err}`);
        }
        for (const warn of report.warnings) {
            lines.push(`  - WARN:  ${warn}`);
        }
    }

    lines.push("-".repeat(64));
    lines.push(
        `Summary: ${summary.passedCount} passed, ${summary.failedCount} failed out of ${summary.totalMinis}.`
    );

    return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    const jsonFlag = process.argv.includes("--json");
    const summary = runMiniContractAudit({ rootDir: DEFAULT_ROOT });

    if (jsonFlag) {
        console.log(JSON.stringify(summary, null, 2));
    } else {
        console.log(formatAuditReport(summary));
    }

    if (!summary.passed) {
        process.exit(1);
    }
}
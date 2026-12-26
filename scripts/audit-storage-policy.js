#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, "..");

const STORAGE_CALL_REGEX =
    /\b(localStorage|sessionStorage)\s*\.\s*(getItem|setItem|removeItem)\s*\(\s*([^,\)\n]+)/g;
const CONST_STRING_REGEX =
    /\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)/g;
const NAMESPACE_PREFIX_REGEX = /^cradle:([a-z0-9-]+):([a-zA-Z0-9._:-]+)$/;
const CLEANUP_DOC_REGEX =
    /(?:cleanup|clear|reset|removeItem|delete|purge|wipe|evict|STORAGE_POLICY)/i;

function stripComments(source) {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
        .replace(/(^|[^:])\/\/.*$/gm, "$1");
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

function walkJsFiles(dirPath) {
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
            results.push(...walkJsFiles(fullPath));
        } else if (entry.isFile() && /\.(?:m?js|cjs)$/i.test(entry.name)) {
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
                miniPath: `projects/${category}/${slug}`,
                absoluteDir: path.join(categoryDir, slug),
            });
        }
    }

    return minis;
}

function extractStringConstants(source) {
    const constants = new Map();
    let match;
    CONST_STRING_REGEX.lastIndex = 0;

    while ((match = CONST_STRING_REGEX.exec(source)) !== null) {
        const varName = match[1];
        const rawVal = match[2] ?? match[3] ?? match[4] ?? "";
        constants.set(varName, rawVal);
    }

    for (const [name, value] of constants.entries()) {
        if (value.includes("${")) {
            const resolved = value.replace(/\$\{\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*\}/g, (_, ref) =>
                constants.has(ref) ? constants.get(ref) : `\${${ref}}`
            );
            constants.set(name, resolved);
        }
    }

    return constants;
}

function resolveKeyExpression(expr, constants) {
    const trimmed = String(expr || "").trim();

    const literalMatch = /^(?:"([^"]*)"|'([^']*)'|`([^`]*)`)$/.exec(trimmed);
    if (literalMatch) {
        const raw = literalMatch[1] ?? literalMatch[2] ?? literalMatch[3] ?? "";
        if (!raw.includes("${")) {
            return { resolved: true, key: raw, isDynamic: false };
        }
        const interpolated = raw.replace(/\$\{\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*\}/g, (_, ref) =>
            constants.has(ref) ? constants.get(ref) : `\${${ref}}`
        );
        return {
            resolved: !interpolated.includes("${"),
            key: interpolated,
            isDynamic: interpolated.includes("${"),
        };
    }

    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(trimmed) && constants.has(trimmed)) {
        const resolvedVal = constants.get(trimmed);
        return {
            resolved: !resolvedVal.includes("${"),
            key: resolvedVal,
            isDynamic: resolvedVal.includes("${"),
        };
    }

    return { resolved: false, key: trimmed, isDynamic: true };
}

export function extractStorageUsages(jsContent, relativeFile = "script.js") {
    const cleanSource = stripComments(String(jsContent || ""));
    const constants = extractStringConstants(cleanSource);
    const usages = [];

    let match;
    STORAGE_CALL_REGEX.lastIndex = 0;

    while ((match = STORAGE_CALL_REGEX.exec(cleanSource)) !== null) {
        const storageApi = match[1];
        const method = match[2];
        const keyExpr = match[3].trim();
        const line = getLineNumber(cleanSource, match.index);
        const keyInfo = resolveKeyExpression(keyExpr, constants);

        usages.push({
            file: relativeFile,
            line,
            storageApi,
            method,
            keyExpression: keyExpr,
            key: keyInfo.key,
            resolved: keyInfo.resolved,
            isDynamic: keyInfo.isDynamic,
        });
    }

    return usages;
}

export function auditProjectsStoragePolicy(options = {}) {
    const rootDir = options.rootDir || DEFAULT_ROOT;
    const minis = discoverMiniDirectories(rootDir);
    const globalNamespaceOwners = new Map();
    const reports = [];
    let totalViolations = 0;

    for (const mini of minis) {
        const violations = [];
        const jsFiles = walkJsFiles(mini.absoluteDir);
        const discoveredKeys = [];
        const miniNamespaces = new Set();

        for (const absFile of jsFiles) {
            const relFile = path.relative(rootDir, absFile).replace(/\\/g, "/");
            const content = fs.readFileSync(absFile, "utf8");
            const usages = extractStorageUsages(content, relFile);

            for (const usage of usages) {
                discoveredKeys.push(usage);

                if (!usage.resolved) {
                    violations.push({
                        rule: "dynamic-storage-key",
                        file: usage.file,
                        line: usage.line,
                        message: `Unresolvable dynamic ${usage.storageApi}.${usage.method}(${usage.keyExpression}) key; prefer static "cradle:${mini.slug}:<key>" constants.`,
                    });
                    continue;
                }

                const nsMatch = NAMESPACE_PREFIX_REGEX.exec(usage.key);
                if (!nsMatch) {
                    violations.push({
                        rule: "unnamespaced-storage-key",
                        file: usage.file,
                        line: usage.line,
                        message: `Storage key "${usage.key}" in ${usage.storageApi}.${usage.method}() does not follow "cradle:<slug>:<key>".`,
                    });
                    continue;
                }

                const keySlug = nsMatch[1];
                miniNamespaces.add(keySlug);

                if (keySlug !== mini.slug) {
                    violations.push({
                        rule: "cross-mini-namespace-leak",
                        file: usage.file,
                        line: usage.line,
                        message: `Mini "${mini.slug}" writes/reads foreign namespace "${keySlug}" via key "${usage.key}".`,
                    });
                }

                if (!globalNamespaceOwners.has(usage.key)) {
                    globalNamespaceOwners.set(usage.key, new Set());
                }
                globalNamespaceOwners.get(usage.key).add(mini.miniPath);
            }
        }

        const usesStorage = discoveredKeys.length > 0;
        if (usesStorage) {
            const archPath = path.join(mini.absoluteDir, "ARCHITECTURE.md");
            if (!fs.existsSync(archPath)) {
                violations.push({
                    rule: "missing-cleanup-documentation",
                    file: `${mini.miniPath}/ARCHITECTURE.md`,
                    line: 1,
                    message: `Mini "${mini.miniPath}" uses Web Storage but is missing ARCHITECTURE.md documenting its keys and cleanup/reset behavior.`,
                });
            } else {
                const archContent = fs.readFileSync(archPath, "utf8");
                const mentionsNamespace =
                    archContent.includes(`cradle:${mini.slug}:`) ||
                    archContent.includes(`cradle:${mini.slug}`);
                const mentionsCleanup = CLEANUP_DOC_REGEX.test(archContent);

                if (!mentionsNamespace || !mentionsCleanup) {
                    violations.push({
                        rule: "missing-cleanup-documentation",
                        file: `${mini.miniPath}/ARCHITECTURE.md`,
                        line: 1,
                        message: `ARCHITECTURE.md in "${mini.miniPath}" must document the "cradle:${mini.slug}:*" storage key and how users clear/reset stored state.`,
                    });
                }
            }
        }

        reports.push({
            category: mini.category,
            slug: mini.slug,
            miniPath: mini.miniPath,
            storageUsageCount: discoveredKeys.length,
            namespaces: [...miniNamespaces].sort(),
            passed: violations.length === 0,
            violationCount: violations.length,
            violations,
        });
    }

    for (const [key, owners] of globalNamespaceOwners.entries()) {
        if (owners.size > 1) {
            const ownerList = [...owners].sort();
            for (const rep of reports) {
                if (owners.has(rep.miniPath)) {
                    rep.violations.push({
                        rule: "cross-mini-namespace-collision",
                        file: rep.miniPath,
                        line: 1,
                        message: `Storage key "${key}" collides across multiple minis: ${ownerList.join(", ")}.`,
                    });
                    rep.violationCount += 1;
                    rep.passed = false;
                }
            }
        }
    }

    totalViolations = reports.reduce((sum, rep) => sum + rep.violationCount, 0);

    return {
        rootDir,
        passed: totalViolations === 0,
        minisAudited: reports.length,
        minisUsingStorage: reports.filter((r) => r.storageUsageCount > 0).length,
        totalViolations,
        reports,
    };
}

export function formatStoragePolicyReport(summary) {
    const lines = [];
    lines.push("Cradle Storage Policy & Namespace Audit");
    lines.push("=".repeat(58));
    lines.push(`Minis audited       : ${summary.minisAudited}`);
    lines.push(`Minis using storage : ${summary.minisUsingStorage}`);
    lines.push(`Total violations    : ${summary.totalViolations}`);
    lines.push("-".repeat(58));

    for (const rep of summary.reports) {
        if (rep.passed) {
            const suffix =
                rep.storageUsageCount > 0
                    ? ` (${rep.storageUsageCount} storage ref(s), ok)`
                    : " (no storage)";
            lines.push(`[PASS] ${rep.miniPath}${suffix}`);
        } else {
            lines.push(`[FAIL] ${rep.miniPath} (${rep.violationCount} violation(s))`);
            for (const v of rep.violations) {
                lines.push(`  - ${v.file}:${v.line} [${v.rule}]: ${v.message}`);
            }
        }
    }

    return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    const jsonMode = process.argv.includes("--json");
    const summary = auditProjectsStoragePolicy({ rootDir: DEFAULT_ROOT });

    if (jsonMode) {
        console.log(JSON.stringify(summary, null, 2));
    } else {
        console.log(formatStoragePolicyReport(summary));
    }

    if (!summary.passed) {
        process.exit(1);
    }
}
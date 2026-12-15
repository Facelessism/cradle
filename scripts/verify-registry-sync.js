#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, "..");

const TABLE_START_MARKER = "<!-- projects-table-start -->";
const TABLE_END_MARKER = "<!-- projects-table-end -->";

function normalizeProjectPath(rawPath) {
    return String(rawPath || "")
        .trim()
        .replace(/\\/g, "/")
        .replace(/^\.\//, "")
        .replace(/\/index\.html$/i, "")
        .replace(/\/+$/, "");
}

export function discoverFilesystemProjects(rootDir = DEFAULT_ROOT) {
    const projectsDir = path.join(rootDir, "projects");
    if (!fs.existsSync(projectsDir)) {
        return [];
    }

    const found = [];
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
            found.push({
                category,
                slug,
                path: `projects/${category}/${slug}`,
            });
        }
    }

    return found;
}

export function loadProjectsRegistry(rootDir = DEFAULT_ROOT) {
    const registryFile = path.join(rootDir, "data", "projects.json");
    if (!fs.existsSync(registryFile)) {
        throw new Error("Missing registry file: data/projects.json");
    }

    let parsed;
    try {
        parsed = JSON.parse(fs.readFileSync(registryFile, "utf8"));
    } catch (err) {
        throw new Error(`Malformed JSON in data/projects.json: ${err.message}`);
    }

    const rawEntries = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.projects)
            ? parsed.projects
            : null;

    if (!rawEntries) {
        throw new Error(
            'Invalid data/projects.json structure: expected an array or an object with a "projects" array.'
        );
    }

    return rawEntries.map((entry, idx) => {
        if (!entry || typeof entry !== "object") {
            throw new Error(`Invalid entry at index ${idx} in data/projects.json.`);
        }

        const category = String(entry.category || "").trim();
        const slug = String(entry.slug || "").trim();
        const title = String(entry.title || entry.name || slug).trim();
        const rawPath =
            entry.path ||
            entry.href ||
            entry.url ||
            (category && slug ? `projects/${category}/${slug}` : "");
        const normalizedPath = normalizeProjectPath(rawPath);

        if (!normalizedPath) {
            throw new Error(
                `Registry entry at index ${idx} is missing a valid path or category/slug.`
            );
        }

        const segments = normalizedPath.split("/");
        const derivedCategory = category || (segments.length >= 3 ? segments[1] : "");
        const derivedSlug = slug || (segments.length >= 3 ? segments[2] : "");

        return {
            index: idx,
            title,
            category: derivedCategory,
            slug: derivedSlug,
            path: normalizedPath,
        };
    });
}

export function parseReadmeProjectsTable(rootDir = DEFAULT_ROOT) {
    const readmeFile = path.join(rootDir, "README.md");
    if (!fs.existsSync(readmeFile)) {
        throw new Error("Missing documentation file: README.md");
    }

    const content = fs.readFileSync(readmeFile, "utf8");
    const startIdx = content.indexOf(TABLE_START_MARKER);
    if (startIdx === -1) {
        throw new Error(`README.md is missing "${TABLE_START_MARKER}" marker.`);
    }

    const afterStart = startIdx + TABLE_START_MARKER.length;
    const endIdx = content.indexOf(TABLE_END_MARKER, afterStart);
    if (endIdx === -1) {
        throw new Error(`README.md is missing "${TABLE_END_MARKER}" marker.`);
    }

    const block = content.slice(afterStart, endIdx);
    const lines = block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.startsWith("|"));

    const dataRows = lines.filter((line, idx) => {
        if (idx === 0) return false;
        const stripped = line.replace(/[|\s:-]/g, "");
        return stripped.length > 0;
    });

    const rows = [];
    for (let i = 0; i < dataRows.length; i += 1) {
        const rowText = dataRows[i];
        const linkMatch = rowText.match(/\[([^\]]+)\]\(([^)]+)\)/);
        if (!linkMatch) {
            throw new Error(
                `Malformed markdown table row in README.md projects block: "${rowText}"`
            );
        }

        const title = linkMatch[1].trim();
        const rawHref = linkMatch[2].trim();
        const normalizedPath = normalizeProjectPath(rawHref);
        const segments = normalizedPath.split("/");

        rows.push({
            rowIndex: i,
            title,
            href: rawHref,
            path: normalizedPath,
            category: segments.length >= 3 ? segments[1] : "",
            slug: segments.length >= 3 ? segments[2] : "",
        });
    }

    return rows;
}

export function verifyRegistrySync(options = {}) {
    const rootDir = options.rootDir || DEFAULT_ROOT;
    const errors = [];

    let fsProjects = [];
    let registryEntries = [];
    let readmeRows = [];

    try {
        fsProjects = discoverFilesystemProjects(rootDir);
    } catch (err) {
        errors.push(err.message);
    }

    try {
        registryEntries = loadProjectsRegistry(rootDir);
    } catch (err) {
        errors.push(err.message);
    }

    try {
        readmeRows = parseReadmeProjectsTable(rootDir);
    } catch (err) {
        errors.push(err.message);
    }

    if (errors.length > 0) {
        return {
            rootDir,
            inSync: false,
            filesystemCount: fsProjects.length,
            registryCount: registryEntries.length,
            readmeCount: readmeRows.length,
            errors,
        };
    }

    const fsPathSet = new Set(fsProjects.map((p) => p.path));
    const registryByPath = new Map();
    const readmeByPath = new Map();

    for (const entry of registryEntries) {
        if (registryByPath.has(entry.path)) {
            errors.push(`Duplicate entry in data/projects.json for "${entry.path}".`);
        }
        registryByPath.set(entry.path, entry);

        if (!fsPathSet.has(entry.path)) {
            errors.push(
                `Missing directory on disk for registry entry "${entry.path}" (${entry.title}).`
            );
        }
    }

    for (const fsProj of fsProjects) {
        if (!registryByPath.has(fsProj.path)) {
            errors.push(
                `Unregistered mini-project on disk: "${fsProj.path}" is missing from data/projects.json.`
            );
        }
    }

    for (const row of readmeRows) {
        if (readmeByPath.has(row.path)) {
            errors.push(`Duplicate row in README.md projects table for "${row.path}".`);
        }
        readmeByPath.set(row.path, row);

        if (!registryByPath.has(row.path)) {
            errors.push(
                `README.md projects table drift: "${row.path}" (${row.title}) is not registered in data/projects.json.`
            );
        } else {
            const regEntry = registryByPath.get(row.path);
            if (regEntry.title && row.title && regEntry.title !== row.title) {
                errors.push(
                    `Title mismatch for "${row.path}": data/projects.json has "${regEntry.title}", README.md has "${row.title}".`
                );
            }
        }
    }

    for (const entry of registryEntries) {
        if (!readmeByPath.has(entry.path)) {
            errors.push(
                `README.md projects table drift: registered project "${entry.path}" (${entry.title}) is missing from README.md.`
            );
        }
    }

    const expectedOrder = [...registryEntries]
        .map((e) => e.path)
        .sort((a, b) => a.localeCompare(b));
    const actualReadmeOrder = readmeRows.map((r) => r.path);

    if (
        expectedOrder.length === actualReadmeOrder.length &&
        expectedOrder.some((val, idx) => val !== actualReadmeOrder[idx])
    ) {
        errors.push(
            "README.md projects table rows are out of canonical alphabetical path order."
        );
    }

    return {
        rootDir,
        inSync: errors.length === 0,
        filesystemCount: fsProjects.length,
        registryCount: registryEntries.length,
        readmeCount: readmeRows.length,
        errors,
    };
}

export function formatSyncReport(result) {
    const lines = [];
    lines.push("Cradle Registry & README Sync Verification");
    lines.push("=".repeat(56));
    lines.push(`Filesystem minis : ${result.filesystemCount}`);
    lines.push(`data/projects.json: ${result.registryCount}`);
    lines.push(`README.md table  : ${result.readmeCount}`);
    lines.push("-".repeat(56));

    if (result.inSync) {
        lines.push("[PASS] All filesystem minis, data/projects.json, and README.md rows are in sync.");
    } else {
        lines.push(`[FAIL] Detected ${result.errors.length} synchronization mismatch(es):`);
        for (const err of result.errors) {
            lines.push(`  - ${err}`);
        }
    }

    return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    const jsonFlag = process.argv.includes("--json");
    const result = verifyRegistrySync({ rootDir: DEFAULT_ROOT });

    if (jsonFlag) {
        console.log(JSON.stringify(result, null, 2));
    } else {
        console.log(formatSyncReport(result));
    }

    if (!result.inSync) {
        process.exit(1);
    }
}
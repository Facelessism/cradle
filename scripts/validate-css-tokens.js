import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REQUIRED_BASE_TOKENS = Object.freeze([
    "--bg-surface",
    "--bg-elevated",
    "--bg-input",
    "--border-color",
    "--text-primary",
    "--text-secondary",
    "--accent-color",
]);

export function stripCssComments(cssText) {
    return String(cssText || "").replace(/\/\*[\s\S]*?\*\//g, "");
}

export function extractBlockContent(cssText, selectorPattern) {
    const cleaned = stripCssComments(cssText);
    const regex = new RegExp(`${selectorPattern}\\s*\\{([\\s\\S]*?)\\}`, "g");
    const blocks = [];
    let match;
    while ((match = regex.exec(cleaned)) !== null) {
        blocks.push(match[1]);
    }
    return blocks.join("\n");
}

export function extractCustomProperties(blockText) {
    const tokens = new Map();
    const propRegex = /(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g;
    let match;
    while ((match = propRegex.exec(blockText)) !== null) {
        tokens.set(match[1].trim(), match[2].trim());
    }
    return tokens;
}

export function findUndefinedVarReferences(cssText, knownTokens = new Set()) {
    const cleaned = stripCssComments(cssText);
    const definedInFile = extractCustomProperties(cleaned);
    const varRegex = /var\(\s*(--[a-zA-Z0-9_-]+)(?:\s*,\s*([^)]+))?\)/g;
    const undefinedRefs = [];
    let match;

    while ((match = varRegex.exec(cleaned)) !== null) {
        const token = match[1].trim();
        const hasFallback = match[2] !== undefined && match[2].trim().length > 0;
        if (!definedInFile.has(token) && !knownTokens.has(token) && !hasFallback) {
            undefinedRefs.push(token);
        }
    }

    return Array.from(new Set(undefinedRefs));
}

export function validateCssTokenText(cssText, options = {}) {
    const requiredTokens = options.requiredTokens || REQUIRED_BASE_TOKENS;
    const checkLightTheme = options.checkLightTheme !== false;
    const globalTokens = new Set(options.globalTokens || []);

    const rootBlock = extractBlockContent(cssText, ":root(?!\\[data-theme)");
    const lightBlock = extractBlockContent(cssText, ':root\\[data-theme="light"\\]');

    const rootTokens = extractCustomProperties(rootBlock);
    const lightTokens = extractCustomProperties(lightBlock);

    const missingRootTokens = requiredTokens.filter((t) => !rootTokens.has(t));
    const missingLightTokens = checkLightTheme
        ? requiredTokens.filter((t) => !lightTokens.has(t))
        : [];

    const known = new Set([...globalTokens, ...rootTokens.keys(), ...lightTokens.keys()]);
    const undefinedVars = findUndefinedVarReferences(cssText, known);

    const errors = [];
    if (rootBlock.trim().length === 0) {
        errors.push("Missing base :root token block.");
    }
    if (missingRootTokens.length > 0) {
        errors.push(`Missing required :root tokens: ${missingRootTokens.join(", ")}`);
    }
    if (checkLightTheme && lightBlock.trim().length === 0) {
        errors.push('Missing :root[data-theme="light"] override block.');
    } else if (checkLightTheme && missingLightTokens.length > 0) {
        errors.push(
            `Missing required :root[data-theme="light"] tokens: ${missingLightTokens.join(", ")}`
        );
    }
    if (undefinedVars.length > 0) {
        errors.push(`Undefined var() references without fallback: ${undefinedVars.join(", ")}`);
    }

    return {
        valid: errors.length === 0,
        rootTokens: Array.from(rootTokens.keys()),
        lightTokens: Array.from(lightTokens.keys()),
        missingRootTokens,
        missingLightTokens,
        undefinedVars,
        errors,
    };
}

export function collectStylesheets(rootDir) {
    const results = [];
    if (!fs.existsSync(rootDir)) return results;

    function walk(currentDir) {
        const entries = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
            const fullPath = path.join(currentDir, entry.name);
            if (entry.isDirectory()) {
                walk(fullPath);
            } else if (entry.isFile() && entry.name.endsWith(".css")) {
                results.push(fullPath);
            }
        }
    }

    walk(rootDir);
    return results.sort();
}

export function validateProjectStylesheets(projectsDir, options = {}) {
    const files = collectStylesheets(projectsDir);
    const reports = files.map((filePath) => {
        const cssText = fs.readFileSync(filePath, "utf8");
        const result = validateCssTokenText(cssText, options);
        return {
            filePath,
            ...result,
        };
    });

    const failed = reports.filter((r) => !r.valid);
    return {
        checkedCount: reports.length,
        passedCount: reports.length - failed.length,
        failedCount: failed.length,
        valid: failed.length === 0,
        reports,
    };
}

function runCli() {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const repoRoot = path.resolve(__dirname, "..");
    const targetDir = process.argv[2]
        ? path.resolve(process.cwd(), process.argv[2])
        : path.join(repoRoot, "projects");

    const summary = validateProjectStylesheets(targetDir);

    if (summary.checkedCount === 0) {
        console.log(`No CSS files found under ${targetDir}.`);
        process.exit(0);
    }

    for (const report of summary.reports) {
        const rel = path.relative(repoRoot, report.filePath);
        if (report.valid) {
            console.log(`PASS  ${rel}`);
        } else {
            console.error(`FAIL  ${rel}`);
            for (const err of report.errors) {
                console.error(`  - ${err}`);
            }
        }
    }

    console.log(
        `\nChecked ${summary.checkedCount} stylesheet(s): ${summary.passedCount} passed, ${summary.failedCount} failed.`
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
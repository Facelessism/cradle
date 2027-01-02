import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SYSTEM_FALLBACK_FONTS = Object.freeze([
    "system-ui",
    "-apple-system",
    "blinkmacsystemfont",
    "segoe ui",
    "roboto",
    "helvetica",
    "arial",
    "sans-serif",
    "serif",
    "monospace",
    "ui-monospace",
    "ui-sans-serif",
    "ui-serif",
]);

export function stripHtmlComments(htmlText) {
    return String(htmlText || "").replace(/<!--[\s\S]*?-->/g, "");
}

export function stripCssComments(cssText) {
    return String(cssText || "").replace(/\/\*[\s\S]*?\*\//g, "");
}

export function parseAttributes(attrString) {
    const attrs = {};
    const attrRegex =
        /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let match;
    while ((match = attrRegex.exec(attrString)) !== null) {
        const key = match[1].toLowerCase();
        const value = match[2] ?? match[3] ?? match[4] ?? "";
        attrs[key] = value.trim();
    }
    return attrs;
}

export function checkGoogleFontLinks(htmlText) {
    const cleaned = stripHtmlComments(htmlText);
    const linkRegex = /<link\b([^>]*)>/gi;
    const issues = [];
    let fontLinkCount = 0;
    let match;

    while ((match = linkRegex.exec(cleaned)) !== null) {
        const attrs = parseAttributes(match[1]);
        const href = attrs.href || "";
        const isGoogleFont = /fonts\.googleapis\.com\/css2?/i.test(href);
        if (!isGoogleFont) continue;

        fontLinkCount += 1;
        const line = cleaned.slice(0, match.index).split("\n").length;

        let displayParam = null;
        try {
            const normalized = href.startsWith("//") ? `https:${href}` : href;
            const url = new URL(normalized);
            displayParam = url.searchParams.get("display");
        } catch {
            issues.push({
                line,
                code: "invalid-font-url",
                href,
                message: `Line ${line}: malformed Google Fonts URL "${href}".`,
            });
            continue;
        }

        if (!displayParam) {
            issues.push({
                line,
                code: "missing-display-swap",
                href,
                message: `Line ${line}: Google Fonts link is missing display=swap ("${href}").`,
            });
        } else if (displayParam.toLowerCase() !== "swap") {
            issues.push({
                line,
                code: "non-swap-display",
                href,
                message: `Line ${line}: Google Fonts link uses display=${displayParam} instead of display=swap.`,
            });
        }
    }

    return {
        fontLinkCount,
        issues,
    };
}

export function checkCssFontStacks(cssText) {
    const cleaned = stripCssComments(cssText);
    const declRegex = /font-family\s*:\s*([^;{}]+);/gi;
    const issues = [];
    let declarationCount = 0;
    let match;

    while ((match = declRegex.exec(cleaned)) !== null) {
        declarationCount += 1;
        const rawValue = match[1].trim();
        const line = cleaned.slice(0, match.index).split("\n").length;

        if (/^inherit$/i.test(rawValue) || /^initial$/i.test(rawValue) \vert{ } \vert{ } /^unset$/i.test(rawValue)) {
            continue;
        }

        const families = rawValue
            .split(",")
            .map((part) => part.trim().replace(/^["']|["']$/g, "").toLowerCase())
            .filter(Boolean);

        if (families.length === 0) {
            issues.push({
                line,
                code: "empty-font-family",
                value: rawValue,
                message: `Line ${line}: empty font-family declaration.`,
            });
            continue;
        }

        const hasFallback = families.some((fam) => SYSTEM_FALLBACK_FONTS.includes(fam));
        if (!hasFallback) {
            issues.push({
                line,
                code: "missing-fallback-font",
                value: rawValue,
                message: `Line ${line}: font-family "${rawValue}" is missing a system/generic fallback font stack.`,
            });
        }
    }

    return {
        declarationCount,
        issues,
    };
}

export function auditProjectFontLoading(htmlText, cssText = "") {
    const htmlResult = checkGoogleFontLinks(htmlText);
    const cssResult = checkCssFontStacks(cssText);
    const issues = [...htmlResult.issues, ...cssResult.issues];

    return {
        valid: issues.length === 0,
        fontLinkCount: htmlResult.fontLinkCount,
        fontDeclarationCount: cssResult.declarationCount,
        issues,
    };
}

export function discoverProjectDirs(projectsRoot) {
    const dirs = [];
    if (!fs.existsSync(projectsRoot)) return dirs;

    const categories = fs.readdirSync(projectsRoot, { withFileTypes: true });
    for (const cat of categories) {
        if (!cat.isDirectory() || cat.name.startsWith(".")) continue;
        const catPath = path.join(projectsRoot, cat.name);
        const entries = fs.readdirSync(catPath, { withFileTypes: true });
        for (const entry of entries) {
            if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
            const projPath = path.join(catPath, entry.name);
            if (fs.existsSync(path.join(projPath, "index.html"))) {
                dirs.push(projPath);
            }
        }
    }

    return dirs.sort();
}

export function validateProjectFonts(projectsRoot) {
    const projectDirs = discoverProjectDirs(projectsRoot);
    const reports = projectDirs.map((projectDir) => {
        const htmlPath = path.join(projectDir, "index.html");
        const htmlText = fs.readFileSync(htmlPath, "utf8");

        const cssFiles = fs
            .readdirSync(projectDir)
            .filter((f) => f.endsWith(".css"))
            .map((f) => fs.readFileSync(path.join(projectDir, f), "utf8"));
        const combinedCss = cssFiles.join("\n");

        return {
            projectDir,
            ...auditProjectFontLoading(htmlText, combinedCss),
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

    const summary = validateProjectFonts(targetDir);

    if (summary.checkedCount === 0) {
        console.log(`No mini-projects with index.html found under ${targetDir}.`);
        process.exit(0);
    }

    for (const report of summary.reports) {
        const rel = path.relative(repoRoot, report.projectDir);
        if (report.valid) {
            console.log(
                `PASS  ${rel} (${report.fontLinkCount} Google Font link(s), ${report.fontDeclarationCount} font-family rule(s))`
            );
        } else {
            console.error(`FAIL  ${rel}`);
            for (const issue of report.issues) {
                console.error(`  - ${issue.message}`);
            }
        }
    }

    console.log(
        `\nChecked ${summary.checkedCount} project(s): ${summary.passedCount} passed, ${summary.failedCount} failed.`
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
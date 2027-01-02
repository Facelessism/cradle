import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function stripCssComments(cssText) {
    return String(cssText || "").replace(/\/\*[\s\S]*?\*\//g, "");
}

export function stripHtmlComments(htmlText) {
    return String(htmlText || "").replace(/<!--[\s\S]*?-->/g, "");
}

export function stripJsComments(jsText) {
    return String(jsText || "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

export function extractCssSelectors(cssText) {
    const cleaned = stripCssComments(cssText);
    const classes = new Set();
    const ids = new Set();

    const headerRegex = /([^{}]+)\{/g;
    let match;

    while ((match = headerRegex.exec(cleaned)) !== null) {
        const header = match[1].trim();
        if (!header || header.startsWith("@")) {
            continue;
        }

        const strippedHeader = header
            .replace(/\[[^\]]*\]/g, "")
            .replace(/:not\(([^)]*)\)/g, "$1")
            .replace(/::?[a-zA-Z-]+(\([^)]*\))?/g, "");

        const classRegex = /\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g;
        let cMatch;
        while ((cMatch = classRegex.exec(strippedHeader)) !== null) {
            classes.add(cMatch[1]);
        }

        const idRegex = /#([a-zA-Z_-][a-zA-Z0-9_-]*)/g;
        let iMatch;
        while ((iMatch = idRegex.exec(strippedHeader)) !== null) {
            ids.add(iMatch[1]);
        }
    }

    return {
        classes: Array.from(classes).sort(),
        ids: Array.from(ids).sort(),
    };
}

export function extractReferencedSelectors(htmlText, jsText = "") {
    const cleanHtml = stripHtmlComments(htmlText);
    const cleanJs = stripJsComments(jsText);

    const classes = new Set();
    const ids = new Set();

    const classAttrRegex = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
    let match;
    while ((match = classAttrRegex.exec(cleanHtml)) !== null) {
        const raw = match[1] ?? match[2] ?? match[3] ?? "";
        for (const token of raw.split(/\s+/)) {
            if (token) classes.add(token);
        }
    }

    const idAttrRegex = /\bid\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
    while ((match = idAttrRegex.exec(cleanHtml)) !== null) {
        const raw = (match[1] ?? match[2] ?? match[3] ?? "").trim();
        if (raw) ids.add(raw);
    }

    const classListRegex = /\.classList\.(?:add|remove|toggle|contains)\(([^)]*)\)/g;
    while ((match = classListRegex.exec(cleanJs)) !== null) {
        const args = match[1];
        const strRegex = /["'`]([a-zA-Z_-][a-zA-Z0-9_-]*)["'`]/g;
        let sMatch;
        while ((sMatch = strRegex.exec(args)) !== null) {
            classes.add(sMatch[1]);
        }
    }

    const classNameAssignRegex = /\.className\s*=\s*["'`]([^"'`]*)["'`]/g;
    while ((match = classNameAssignRegex.exec(cleanJs)) !== null) {
        for (const token of match[1].split(/\s+/)) {
            if (/^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(token)) {
                classes.add(token);
            }
        }
    }

    const selectorCallRegex = /(?:querySelector|querySelectorAll|closest|matches)\(\s*["'`]([^"'`]+)["'`]\s*\)/g;
    while ((match = selectorCallRegex.exec(cleanJs)) !== null) {
        const sel = match[1];
        const cRegex = /\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g;
        let cMatch;
        while ((cMatch = cRegex.exec(sel)) !== null) {
            classes.add(cMatch[1]);
        }
        const iRegex = /#([a-zA-Z_-][a-zA-Z0-9_-]*)/g;
        let iMatch;
        while ((iMatch = iRegex.exec(sel)) !== null) {
            ids.add(iMatch[1]);
        }
    }

    const getByIdRegex = /getElementById\(\s*["'`]([a-zA-Z_-][a-zA-Z0-9_-]*)["'`]\s*\)/g;
    while ((match = getByIdRegex.exec(cleanJs)) !== null) {
        ids.add(match[1]);
    }

    const rawStringTokenRegex = /["'`]([a-zA-Z_-][a-zA-Z0-9_-]*)["'`]/g;
    while ((match = rawStringTokenRegex.exec(cleanJs)) !== null) {
        classes.add(match[1]);
    }

    return { classes, ids };
}

export function auditUnusedCss(cssText, htmlText, jsText = "", options = {}) {
    const ignoreClasses = new Set(options.ignoreClasses || []);
    const ignoreIds = new Set(options.ignoreIds || []);

    const defined = extractCssSelectors(cssText);
    const referenced = extractReferencedSelectors(htmlText, jsText);

    const unusedClasses = defined.classes.filter(
        (cls) => !referenced.classes.has(cls) && !ignoreClasses.has(cls)
    );
    const unusedIds = defined.ids.filter(
        (id) => !referenced.ids.has(id) && !ignoreIds.has(id)
    );

    const issues = [
        ...unusedClasses.map((cls) => ({
            type: "class",
            selector: `.${cls}`,
            message: `Unused class selector ".${cls}".`,
        })), ...unusedIds.map((id) => ({
            type: "id", selector: `#${id}`,
            message: `Unused ID selector "#${id}".`,
        })),
    ];

    return {
        valid: issues.length === 0,
        definedClasses: defined.classes.length,
        definedIds: defined.ids.length,
        unusedClasses,
        unusedIds,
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
            if (
                fs.existsSync(path.join(projPath, "index.html")) &&
                fs.existsSync(path.join(projPath, "style.css"))
            ) {
                dirs.push(projPath);
            }
        }
    }

    return dirs.sort();
}

export function validateProjectUnusedCss(projectsRoot, options = {}) {
    const projectDirs = discoverProjectDirs(projectsRoot);
    const reports = projectDirs.map((projectDir) => {
        const cssText = fs.readFileSync(path.join(projectDir, "style.css"), "utf8");
        const htmlText = fs.readFileSync(path.join(projectDir, "index.html"), "utf8");

        const jsFiles = fs
            .readdirSync(projectDir)
            .filter((f) => f.endsWith(".js"))
            .map((f) => fs.readFileSync(path.join(projectDir, f), "utf8"));
        const combinedJs = jsFiles.join("\n");

        return {
            projectDir,
            ...auditUnusedCss(cssText, htmlText, combinedJs, options),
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

    const summary = validateProjectUnusedCss(targetDir);

    if (summary.checkedCount === 0) {
        console.log(`No mini-projects with index.html and style.css found under ${targetDir}.`);
        process.exit(0);
    }

    for (const report of summary.reports) {
        const rel = path.relative(repoRoot, report.projectDir);
        if (report.valid) {
            console.log(
                `PASS  ${rel} (${report.definedClasses} class(es), ${report.definedIds} id(s))`);
        } else {
            console.error(`FAIL  ${rel}`);
            for (const issue of report.issues) {
                console.error(`  - ${issue.message}`);
            }
        }
    } console.log(`\nChecked ${summary.checkedCount} project(s): ${summary.passedCount} passed,${summary.failedCount} failed.`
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
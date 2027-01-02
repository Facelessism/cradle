import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const REQUIRED_META_NAMES = Object.freeze(["description", "viewport"]);
export const REQUIRED_OG_PROPERTIES = Object.freeze(["og:title", "og:url"]);

export function stripHtmlComments(htmlText) {
    return String(htmlText || "").replace(/<!--[\s\S]*?-->/g, "");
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

export function extractTitle(htmlText) {
    const cleaned = stripHtmlComments(htmlText);
    const match = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(cleaned);
    return match ? match[1].trim() : "";
}

export function extractMetaTags(htmlText) {
    const cleaned = stripHtmlComments(htmlText);
    const metaRegex = /<meta\b([^>]*)>/gi;
    const metas = [];
    let match;
    while ((match = metaRegex.exec(cleaned)) !== null) {
        const attrs = parseAttributes(match[1]);
        const line = cleaned.slice(0, match.index).split("\n").length;
        metas.push({ line, attrs });
    }
    return metas;
}

export function isValidOgUrl(rawUrl) {
    const value = String(rawUrl || "").trim();
    if (!value) return false;
    try {
        const parsed = new URL(value);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
        return false;
    }
}

export function auditHtmlMetaTags(htmlText, options = {}) {
    const checkOgMatchTitle = options.checkOgMatchTitle !== false;
    const title = extractTitle(htmlText);
    const metas = extractMetaTags(htmlText);

    const byName = new Map();
    const byProperty = new Map();

    for (const meta of metas) {
        const name = (meta.attrs.name || "").toLowerCase();
        const prop = (meta.attrs.property || "").toLowerCase();
        const content = (meta.attrs.content || "").trim();

        if (name) byName.set(name, { content, line: meta.line });
        if (prop) byProperty.set(prop, { content, line: meta.line });
    }

    const issues = [];

    for (const name of REQUIRED_META_NAMES) {
        const entry = byName.get(name);
        if (!entry) {
            issues.push({
                code: `missing-meta-${name}`,
                message: `Missing <meta name="${name}"> tag.`,
            });
        } else if (!entry.content) {
            issues.push({
                code: `empty-meta-${name}`,
                line: entry.line,
                message: `Line ${entry.line}: <meta name="${name}"> has an empty content attribute.`,
            });
        }
    }

    for (const prop of REQUIRED_OG_PROPERTIES) {
        const entry = byProperty.get(prop);
        if (!entry) {
            issues.push({
                code: `missing-${prop.replace(":", "-")}`,
                message: `Missing <meta property="${prop}"> tag.`,
            });
        } else if (!entry.content) {
            issues.push({
                code: `empty-${prop.replace(":", "-")}`,
                line: entry.line,
                message: `Line ${entry.line}: <meta property="${prop}"> has an empty content attribute.`,
            });
        }
    }

    const ogUrl = byProperty.get("og:url");
    if (ogUrl && ogUrl.content && !isValidOgUrl(ogUrl.content)) {
        issues.push({
            code: "invalid-og-url",
            line: ogUrl.line,
            message: `Line ${ogUrl.line}: og:url "${ogUrl.content}" must be an absolute http/https URL.`,
        });
    }

    const ogTitle = byProperty.get("og:title");
    if (checkOgMatchTitle && title && ogTitle && ogTitle.content && ogTitle.content !== title) {
        issues.push({
            code: "og-title-mismatch",
            line: ogTitle.line,
            message: `Line ${ogTitle.line}: og:title ("${ogTitle.content}") does not match <title> ("${title}").`,
        });
    }

    return {
        valid: issues.length === 0,
        title,
        metaCount: metas.length,
        issues,
    };
}

export function discoverProjectHtmlFiles(projectsRoot) {
    const files = [];
    if (!fs.existsSync(projectsRoot)) return files;

    const categories = fs.readdirSync(projectsRoot, { withFileTypes: true });
    for (const cat of categories) {
        if (!cat.isDirectory() || cat.name.startsWith(".")) continue;
        const catPath = path.join(projectsRoot, cat.name);
        const entries = fs.readdirSync(catPath, { withFileTypes: true });
        for (const entry of entries) {
            if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
            const htmlPath = path.join(catPath, entry.name, "index.html");
            if (fs.existsSync(htmlPath)) {
                files.push(htmlPath);
            }
        }
    }

    return files.sort();
}

export function validateProjectMetaTags(projectsRoot, options = {}) {
    const files = discoverProjectHtmlFiles(projectsRoot);
    const reports = files.map((filePath) => {
        const html = fs.readFileSync(filePath, "utf8");
        return {
            filePath,
            ...auditHtmlMetaTags(html, options),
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

    const summary = validateProjectMetaTags(targetDir);

    if (summary.checkedCount === 0) {
        console.log(`No mini-project index.html files found under ${targetDir}.`);
        process.exit(0);
    }

    for (const report of summary.reports) {
        const rel = path.relative(repoRoot, report.filePath);
        if (report.valid) {
            console.log(`PASS  ${rel}`);
        } else {
            console.error(`FAIL  ${rel}`);
            for (const issue of report.issues) {
                console.error(`  - ${issue.message}`);
            }
        }
    }

    console.log(
        `\nChecked ${summary.checkedCount} index.html file(s): ${summary.passedCount} passed, ${summary.failedCount} failed.`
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
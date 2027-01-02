import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_TEXT_EXTENSIONS = Object.freeze([
    ".js",
    ".mjs",
    ".cjs",
    ".ts",
    ".html",
    ".css",
    ".json",
    ".md",
    ".svg",
    ".yml",
    ".yaml",
    ".txt",
]);

export const DEFAULT_IGNORED_DIRS = Object.freeze([
    ".git",
    "node_modules",
    "dist",
    "build",
    "coverage",
]);

export function parseGitattributes(content) {
    const rules = [];
    const lines = String(content || "").split(/\r?\n/);

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;

        const parts = line.split(/\s+/);
        if (parts.length < 2) continue;

        const pattern = parts[0];
        const attrs = parts.slice(1);

        let eol = null;
        for (const attr of attrs) {
            if (attr === "eol=lf") eol = "lf";
            else if (attr === "eol=crlf") eol = "crlf";
            else if (attr === "binary" || attr === "-text") eol = "binary";
        }

        if (eol) {
            rules.push({ pattern, eol });
        }
    }

    return rules;
}

export function matchSimpleGlob(filePath, pattern) {
    const normalizedPath = filePath.replace(/\\/g, "/");
    const normalizedPattern = pattern.replace(/\\/g, "/");

    if (normalizedPattern === "*") return true;

    const escaped = normalizedPattern
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*\*/g, "\x00GLOBSTAR\x00")
        .replace(/\*/g, "[^/]*")
        .replace(/\?/g, "[^/]")
        .replace(/\x00GLOBSTAR\x00/g, ".*");

    if (normalizedPattern.includes("/")) {
        return new RegExp(`^${escaped}$`).test(normalizedPath);
    }
    const baseName = path.posix.basename(normalizedPath);
    return new RegExp(`^${escaped}$`).test(baseName);
}

export function resolveExpectedEol(relativePath, gitattributesRules = [], fallback = "lf") {
    let expected = fallback;
    for (const rule of gitattributesRules) {
        if (matchSimpleGlob(relativePath, rule.pattern)) {
            expected = rule.eol;
        }
    }
    return expected;
}

export function inspectLineEndings(bufferOrText) {
    const buffer = Buffer.isBuffer(bufferOrText)
        ? bufferOrText
        : Buffer.from(String(bufferOrText ?? ""), "utf8");

    if (buffer.includes(0)) {
        return {
            isBinary: true,
            hasCrlf: false,
            hasLoneCr: false,
            hasLf: false,
            crlfCount: 0,
            loneCrCount: 0,
            lfCount: 0,
            firstCrlfLine: null,
        };
    }

    const text = buffer.toString("utf8");
    let crlfCount = 0;
    let loneCrCount = 0;
    let lfCount = 0;
    let firstCrlfLine = null;
    let currentLine = 1;

    for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        if (ch === "\r") {
            if (text[i + 1] === "\n") {
                crlfCount += 1;
                if (firstCrlfLine === null) firstCrlfLine = currentLine;
                currentLine += 1;
                i += 1;
            } else {
                loneCrCount += 1;
            }
        } else if (ch === "\n") {
            lfCount += 1;
            currentLine += 1;
        }
    }

    return {
        isBinary: false,
        hasCrlf: crlfCount > 0,
        hasLoneCr: loneCrCount > 0,
        hasLf: lfCount > 0,
        crlfCount,
        loneCrCount,
        lfCount,
        firstCrlfLine,
    };
}

export function collectTargetFiles(rootDir, options = {}) {
    const extensions = new Set(
        (options.extensions || DEFAULT_TEXT_EXTENSIONS).map((e) => e.toLowerCase())
    );
    const ignoredDirs = new Set(options.ignoredDirs || DEFAULT_IGNORED_DIRS);
    const files = [];

    if (!fs.existsSync(rootDir)) return files;

    function walk(currentDir) {
        const entries = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.isDirectory()) {
                if (ignoredDirs.has(entry.name)) continue;
                walk(path.join(currentDir, entry.name));
            } else if (entry.isFile()) {
                const ext = path.extname(entry.name).toLowerCase();
                if (extensions.has(ext) || entry.name === ".gitattributes") {
                    files.push(path.join(currentDir, entry.name));
                }
            }
        }
    }

    walk(rootDir);
    return files.sort();
}

export function validateLineEndingsInDir(targetDir, options = {}) {
    const rootDir = options.rootDir || targetDir;
    const gitattributesPath = path.join(rootDir, ".gitattributes");
    const rules = fs.existsSync(gitattributesPath)
        ? parseGitattributes(fs.readFileSync(gitattributesPath, "utf8"))
        : [];

    const files = collectTargetFiles(targetDir, options);
    const reports = [];

    for (const filePath of files) {
        const relPath = path.relative(rootDir, filePath).replace(/\\/g, "/");
        const expectedEol = resolveExpectedEol(relPath, rules, options.defaultEol || "lf");
        if (expectedEol === "binary") {
            continue;
        }

        const buffer = fs.readFileSync(filePath);
        const stats = inspectLineEndings(buffer);
        if (stats.isBinary) {
            continue;
        }

        const issues = [];
        if (expectedEol === "lf") {
            if (stats.hasCrlf) {
                issues.push(
                    `Found ${stats.crlfCount} CRLF sequence(s) (first at line ${stats.firstCrlfLine}); expected LF.`
                );
            }
            if (stats.hasLoneCr) {
                issues.push(`Found ${stats.loneCrCount} lone CR sequence(s); expected LF.`);
            }
        } else if (expectedEol === "crlf") {
            if (stats.hasLf) {
                issues.push(`Found ${stats.lfCount} bare LF sequence(s); expected CRLF.`);
            }
            if (stats.hasLoneCr) {
                issues.push(`Found ${stats.loneCrCount} lone CR sequence(s); expected CRLF.`);
            }
        }

        reports.push({
            filePath,
            relativePath: relPath,
            expectedEol,
            valid: issues.length === 0,
            stats,
            issues,
        });
    }

    const failedCount = reports.filter((r) => !r.valid).length;
    return {
        checkedCount: reports.length,
        passedCount: reports.length - failedCount,
        failedCount,
        valid: failedCount === 0,
        rulesLoaded: rules.length,
        reports,
    };
}

function runCli() {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const repoRoot = path.resolve(__dirname, "..");
    const targetDir = process.argv[2]
        ? path.resolve(process.cwd(), process.argv[2])
        : repoRoot;

    const summary = validateLineEndingsInDir(targetDir, { rootDir: repoRoot });

    if (summary.checkedCount === 0) {
        console.log(`No matching text source files found under ${targetDir}.`);
        process.exit(0);
    }

    for (const report of summary.reports) {
        if (!report.valid) {
            console.error(`FAIL  ${report.relativePath} (expected ${report.expectedEol.toUpperCase()})`);
            for (const issue of report.issues) {
                console.error(`  - ${issue}`);
            }
        }
    }

    console.log(
        `Checked ${summary.checkedCount} file(s) (${summary.rulesLoaded} .gitattributes rule(s)): ${summary.passedCount} passed, ${summary.failedCount} failed.`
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
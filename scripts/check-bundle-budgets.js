import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

export const DEFAULT_BUDGETS_BYTES = Object.freeze({
    ".html": 32 * 1024,
    ".css": 24 * 1024,
    ".js": 64 * 1024,
    ".mjs": 64 * 1024,
    projectTotal: 150 * 1024,
});

export function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KiB`;
}

export function measureFileBytes(filePath) {
    const content = fs.readFileSync(filePath);
    const rawBytes = content.length;
    const gzipBytes = zlib.gzipSync(content, { level: 9 }).length;
    return { rawBytes, gzipBytes };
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

export function collectAssetFiles(projectDir, extensions = [".html", ".css", ".js", ".mjs"]) {
    const allowed = new Set(extensions);
    const files = [];

    function walk(dir) {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                walk(fullPath);
            } else if (entry.isFile() && allowed.has(path.extname(entry.name).toLowerCase())) {
                files.push(fullPath);
            }
        }
    }

    walk(projectDir);
    return files.sort();
}

export function checkProjectBudget(projectDir, options = {}) {
    const budgets = { ...DEFAULT_BUDGETS_BYTES, ...(options.budgets || {}) };
    const useGzip = Boolean(options.useGzip);
    const assetFiles = collectAssetFiles(projectDir);

    let totalRawBytes = 0;
    let totalGzipBytes = 0;
    const files = [];
    const violations = [];

    for (const filePath of assetFiles) {
        const ext = path.extname(filePath).toLowerCase();
        const { rawBytes, gzipBytes } = measureFileBytes(filePath);
        totalRawBytes += rawBytes;
        totalGzipBytes += gzipBytes;

        const measured = useGzip ? gzipBytes : rawBytes;
        const limit = budgets[ext];
        const overLimit = typeof limit === "number" && measured > limit;

        files.push({
            file: path.relative(projectDir, filePath),
            ext,
            rawBytes,
            gzipBytes,
            limit: typeof limit === "number" ? limit : null,
            overLimit,
        });

        if (overLimit) {
            violations.push(
                `${path.relative(projectDir, filePath)} (${formatBytes(measured)}) exceeds ${ext} budget of ${formatBytes(limit)}`
            );
        }
    }

    const totalMeasured = useGzip ? totalGzipBytes : totalRawBytes;
    const totalOverLimit =
        typeof budgets.projectTotal === "number" && totalMeasured > budgets.projectTotal;

    if (totalOverLimit) {
        violations.push(
            `Project total (${formatBytes(totalMeasured)}) exceeds budget of ${formatBytes(budgets.projectTotal)}`
        );
    }

    return {
        projectDir,
        valid: violations.length === 0,
        useGzip,
        totalRawBytes,
        totalGzipBytes,
        totalLimit: typeof budgets.projectTotal === "number" ? budgets.projectTotal : null,
        files,
        violations,
    };
}

export function checkAllProjectBudgets(projectsRoot, options = {}) {
    const projectDirs = discoverProjectDirs(projectsRoot);
    const reports = projectDirs.map((dir) => checkProjectBudget(dir, options));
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
    const args = process.argv.slice(2);
    const useGzip = args.includes("--gzip");
    const dirArg = args.find((a) => !a.startsWith("--"));
    const projectsRoot = dirArg
        ? path.resolve(process.cwd(), dirArg)
        : path.join(repoRoot, "projects");

    const summary = checkAllProjectBudgets(projectsRoot, { useGzip });

    if (summary.checkedCount === 0) {
        console.log(`No mini-projects with index.html found under ${projectsRoot}.`);
        process.exit(0);
    }

    const modeLabel = useGzip ? "gzip" : "raw";
    for (const report of summary.reports) {
        const rel = path.relative(repoRoot, report.projectDir);
        const totalStr = formatBytes(useGzip ? report.totalGzipBytes : report.totalRawBytes);
        if (report.valid) {
            console.log(`PASS  ${rel} (${totalStr} ${modeLabel})`);
        } else {
            console.error(`FAIL  ${rel} (${totalStr} ${modeLabel})`);
            for (const v of report.violations) {
                console.error(`  - ${v}`);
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
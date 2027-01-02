import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ASSET_EXTENSIONS = Object.freeze([".html", ".css", ".js", ".mjs"]);

export function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
    if (bytes < 1024) return `${Math.round(bytes)} B`;
    return `${(bytes / 1024).toFixed(1)} KiB`;
}

export function discoverProjects(projectsRoot) {
    const projects = [];
    if (!fs.existsSync(projectsRoot)) return projects;

    const categories = fs
        .readdirSync(projectsRoot, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith("."))
        .map((d) => d.name)
        .sort();

    for (const category of categories) {
        const catDir = path.join(projectsRoot, category);
        const entries = fs
            .readdirSync(catDir, { withFileTypes: true })
            .filter((d) => d.isDirectory() && !d.name.startsWith("."))
            .map((d) => d.name)
            .sort();

        for (const slug of entries) {
            const projectDir = path.join(catDir, slug);
            if (fs.existsSync(path.join(projectDir, "index.html"))) {
                projects.push({ category, slug, projectDir });
            }
        }
    }

    return projects;
}

export function measureProjectAssets(projectDir, extensions = ASSET_EXTENSIONS) {
    const allowed = new Set(extensions.map((e) => e.toLowerCase()));
    let totalBytes = 0;
    let fileCount = 0;
    const byExtension = {};

    function walk(dir) {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                walk(fullPath);
            } else if (entry.isFile()) {
                const ext = path.extname(entry.name).toLowerCase();
                if (!allowed.has(ext)) continue;
                const size = fs.statSync(fullPath).size;
                totalBytes += size;
                fileCount += 1;
                byExtension[ext] = (byExtension[ext] || 0) + size;
            }
        }
    }

    walk(projectDir);
    return { totalBytes, fileCount, byExtension };
}

export function collectTestFiles(testsRoot) {
    if (!fs.existsSync(testsRoot)) return [];
    const results = [];
    const entries = fs.readdirSync(testsRoot, { withFileTypes: true });
    for (const entry of entries) {
        if (entry.isFile() && /\.test\.(?:js|mjs|cjs)$/.test(entry.name)) {
            results.push(entry.name);
        }
    }
    return results.sort();
}

export function findMatchingTests(slug, testFiles) {
    const target = String(slug || "").toLowerCase();
    return testFiles.filter((fileName) => {
        const lower = fileName.toLowerCase();
        return (
            lower === `${target}.test.js` ||
            lower === `${target}.test.mjs` ||
            lower.startsWith(`${target}-`) ||
            lower.startsWith(`${target}.`)
        );
    });
}

export function computeRepoStats(projectsRoot, testsRoot) {
    const projects = discoverProjects(projectsRoot);
    const testFiles = collectTestFiles(testsRoot);

    const projectReports = [];
    const categoryMap = new Map();

    let grandTotalBytes = 0;
    let grandTotalFiles = 0;
    let testedCount = 0;

    for (const proj of projects) {
        const assets = measureProjectAssets(proj.projectDir);
        const matchedTests = findMatchingTests(proj.slug, testFiles);
        const hasTests = matchedTests.length > 0;

        grandTotalBytes += assets.totalBytes;
        grandTotalFiles += assets.fileCount;
        if (hasTests) testedCount += 1;

        projectReports.push({
            category: proj.category,
            slug: proj.slug,
            totalBytes: assets.totalBytes,
            fileCount: assets.fileCount,
            byExtension: assets.byExtension,
            hasTests,
            testFiles: matchedTests,
        });

        if (!categoryMap.has(proj.category)) {
            categoryMap.set(proj.category, {
                category: proj.category,
                projectCount: 0,
                testedCount: 0,
                totalBytes: 0,
                fileCount: 0,
            });
        }
        const cat = categoryMap.get(proj.category);
        cat.projectCount += 1;
        cat.totalBytes += assets.totalBytes;
        cat.fileCount += assets.fileCount;
        if (hasTests) cat.testedCount += 1;
    }

    const categories = Array.from(categoryMap.values())
        .sort((a, b) => a.category.localeCompare(b.category))
        .map((cat) => ({
            ...cat,
            avgBytes: cat.projectCount > 0 ? Math.round(cat.totalBytes / cat.projectCount) : 0,
            testCoveragePct:
                cat.projectCount > 0 ? Math.round((cat.testedCount / cat.projectCount) * 100) : 0,
        }));

    const untestedProjects = projectReports
        .filter((p) => !p.hasTests)
        .map((p) => `${p.category}/${p.slug}`);

    return {
        totalProjects: projectReports.length,
        totalCategories: categories.length,
        totalFiles: grandTotalFiles,
        totalBytes: grandTotalBytes,
        avgProjectBytes:
            projectReports.length > 0 ? Math.round(grandTotalBytes / projectReports.length) : 0,
        testedProjects: testedCount,
        untestedProjectsCount: untestedProjects.length,
        testCoveragePct:
            projectReports.length > 0 ? Math.round((testedCount / projectReports.length) * 100) : 0,
        categories,
        projects: projectReports,
        untestedProjects,
    };
}

export function formatMarkdownReport(stats) {
    const lines = [
        "# Repository Stats Report",
        "",
        `- **Total mini-projects:** ${stats.totalProjects} across ${stats.totalCategories} categor${stats.totalCategories === 1 ? "y" : "ies"}`,
        `- **Total tracked asset size:** ${formatBytes(stats.totalBytes)} (${stats.totalFiles} files)`,
        `- **Average project size:** ${formatBytes(stats.avgProjectBytes)}`,
        `- **Unit-test coverage mapping:** ${stats.testedProjects}/${stats.totalProjects} (${stats.testCoveragePct}%)`,
        "",
        "## Category Breakdown",
        "",
        "| Category | Projects | Tested | Coverage | Total Size | Avg Size |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
    ];

    for (const cat of stats.categories) {
        lines.push(
            `| \`${cat.category}\` | ${cat.projectCount} | ${cat.testedCount} | ${cat.testCoveragePct}% | ${formatBytes(cat.totalBytes)} | ${formatBytes(cat.avgBytes)} |`
        );
    }

    lines.push("", "## Untested Mini-Projects", "");
    if (stats.untestedProjects.length === 0) {
        lines.push("All discovered mini-projects have a matching test file.");
    } else {
        for (const rel of stats.untestedProjects) {
            lines.push(`- \`projects/${rel}/\``);
        }
    }

    return `${lines.join("\n")}\n`;
}

function runCli() {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const repoRoot = path.resolve(__dirname, "..");
    const args = process.argv.slice(2);
    const asJson = args.includes("--json");
    const positional = args.filter((a) => !a.startsWith("--"));

    const projectsRoot = positional[0]
        ? path.resolve(process.cwd(), positional[0])
        : path.join(repoRoot, "projects");
    const testsRoot = positional[1]
        ? path.resolve(process.cwd(), positional[1])
        : path.join(repoRoot, "tests");

    const stats = computeRepoStats(projectsRoot, testsRoot);

    if (asJson) {
        console.log(JSON.stringify(stats, null, 2));
    } else {
        process.stdout.write(formatMarkdownReport(stats));
    }
}

const isMain =
    process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
    runCli();
}
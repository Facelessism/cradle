import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function stripHtmlComments(htmlText) {
    return String(htmlText || "").replace(/<!--[\s\S]*?-->/g, "");
}

export function stripJsComments(jsText) {
    return String(jsText || "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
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

export function detectDialogsInHtml(htmlText) {
    const cleaned = stripHtmlComments(htmlText);
    const dialogs = [];
    const tagRegex = /<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g;
    let match;

    while ((match = tagRegex.exec(cleaned)) !== null) {
        const tag = match[1].toLowerCase();
        const attrs = parseAttributes(match[2]);
        const role = (attrs.role || "").toLowerCase();
        const isNativeDialog = tag === "dialog";
        const isAriaDialog = role === "dialog" || role === "alertdialog";

        if (!isNativeDialog && !isAriaDialog) continue;

        const line = cleaned.slice(0, match.index).split("\n").length;
        const hasLabel = Boolean(attrs["aria-label"] || attrs["aria-labelledby"]);
        const hasAriaModal = attrs["aria-modal"] === "true";

        dialogs.push({
            line,
            tag,
            id: attrs.id || null,
            isNativeDialog,
            role: role || (isNativeDialog ? "dialog" : ""),
            hasLabel,
            hasAriaModal,
        });
    }

    return dialogs;
}

export function analyzeDialogBehaviorInJs(jsText) {
    const cleaned = stripJsComments(jsText);

    const hasEscapeKeyHandler =
        /(?:e|event|evt)\.key\s*===\s*["']Escape["']/.test(cleaned) ||
        /(?:e|event|evt)\.code\s*===\s*["']Escape["']/.test(cleaned) ||
        /case\s+["']Escape["']\s*:/.test(cleaned);

    const hasCancelEventHandler = /addEventListener\s*\(\s*["']cancel["']/.test(cleaned);

    const savesActiveElement = /document\.activeElement\b/.test(cleaned);
    const restoresFocus = /\.focus\s*\(/.test(cleaned);
    const hasFocusRestoration = savesActiveElement && restoresFocus;

    const hasShowModal = /\.showModal\s*\(/.test(cleaned);
    const hasCloseCall = /\.close\s*\(/.test(cleaned);

    return {
        hasEscapeKeyHandler,
        hasCancelEventHandler,
        savesActiveElement,
        restoresFocus,
        hasFocusRestoration,
        hasShowModal,
        hasCloseCall,
    };
}

export function auditProjectDialogA11y(htmlText, jsText = "") {
    const dialogs = detectDialogsInHtml(htmlText);
    if (dialogs.length === 0) {
        return {
            valid: true,
            dialogCount: 0,
            issues: [],
            jsAnalysis: null,
        };
    }

    const issues = [];
    const hasCustomDialog = dialogs.some((d) => !d.isNativeDialog);
    const hasNativeDialog = dialogs.some((d) => d.isNativeDialog);
    const jsAnalysis = analyzeDialogBehaviorInJs(jsText);

    for (const dialog of dialogs) {
        if (!dialog.hasLabel) {
            issues.push({
                line: dialog.line,
                code: "missing-dialog-label",
                message: `Line ${dialog.line}: <${dialog.tag}> dialog is missing aria-label or aria-labelledby.`,
            });
        }
        if (!dialog.isNativeDialog && !dialog.hasAriaModal) {
            issues.push({
                line: dialog.line,
                code: "missing-aria-modal",
                message: `Line ${dialog.line}: custom role="${dialog.role}" dialog should set aria-modal="true".`,
            });
        }
    }

    if (hasCustomDialog && !jsAnalysis.hasEscapeKeyHandler) {
        issues.push({
            line: null,
            code: "missing-escape-handler",
            message:
                'Custom dialog detected without an Escape key handler (e.key === "Escape").',
        });
    }

    if (hasNativeDialog && !jsAnalysis.hasShowModal && !jsAnalysis.hasEscapeKeyHandler) {
        issues.push({
            line: null,
            code: "missing-native-escape",
            message:
                'Native <dialog> detected without showModal() or an explicit Escape key handler.',
        });
    }

    if (!jsAnalysis.hasFocusRestoration) {
        issues.push({
            line: null,
            code: "missing-focus-restoration",
            message:
                "Dialog detected without focus restoration pattern (saving document.activeElement and calling .focus() on close).",
        });
    }

    return {
        valid: issues.length === 0,
        dialogCount: dialogs.length,
        issues,
        jsAnalysis,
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

export function validateProjectDialogs(projectsRoot) {
    const projectDirs = discoverProjectDirs(projectsRoot);
    const reports = projectDirs.map((projectDir) => {
        const htmlPath = path.join(projectDir, "index.html");
        const htmlText = fs.readFileSync(htmlPath, "utf8");

        const jsFiles = fs
            .readdirSync(projectDir)
            .filter((f) => f.endsWith(".js"))
            .map((f) => fs.readFileSync(path.join(projectDir, f), "utf8"));
        const combinedJs = jsFiles.join("\n");

        return {
            projectDir,
            ...auditProjectDialogA11y(htmlText, combinedJs),
        };
    });

    const withDialogs = reports.filter((r) => r.dialogCount > 0);
    const failedCount = reports.filter((r) => !r.valid).length;

    return {
        checkedCount: reports.length,
        dialogProjectsCount: withDialogs.length,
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

    const summary = validateProjectDialogs(targetDir);

    if (summary.checkedCount === 0) {
        console.log(`No mini-projects with index.html found under ${targetDir}.`);
        process.exit(0);
    }

    for (const report of summary.reports) {
        const rel = path.relative(repoRoot, report.projectDir);
        if (report.dialogCount === 0) {
            continue;
        }
        if (report.valid) {
            console.log(`PASS  ${rel} (${report.dialogCount} dialog(s))`);
        } else {
            console.error(`FAIL  ${rel} (${report.dialogCount} dialog(s))`);
            for (const issue of report.issues) {
                console.error(`  - ${issue.message}`);
            }
        }
    }

    console.log(
        `\nChecked ${summary.checkedCount} project(s) (${summary.dialogProjectsCount} with dialogs): ${summary.passedCount} passed, ${summary.failedCount} failed.`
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
import {
    DEFAULT_MARKDOWN,
    parseMarkdownToHtml,
    getDocumentStats,
} from "./mdParser.js";

function init() {
    const mdInput = document.getElementById("md-input");
    const htmlPreview = document.getElementById("html-preview");
    const rawHtmlOutput = document.getElementById("raw-html-output");
    const previewHeading = document.getElementById("preview-heading");
    const workspace = document.getElementById("workspace");
    const docStats = document.getElementById("doc-stats");
    const viewBtns = document.querySelectorAll(".view-tabs .chip[data-view]");
    const resetSampleBtn = document.getElementById("reset-sample-btn");
    const copyHtmlBtn = document.getElementById("copy-html-btn");
    const downloadHtmlBtn = document.getElementById("download-html-btn");
    const downloadMdBtn = document.getElementById("download-md-btn");

    if (!mdInput || !htmlPreview || !rawHtmlOutput || !workspace) return;

    let currentView = "split";
    let lastHtml = "";

    function render() {
        const markdown = mdInput.value;
        lastHtml = parseMarkdownToHtml(markdown);
        htmlPreview.innerHTML = lastHtml;
        rawHtmlOutput.textContent = lastHtml;

        const stats = getDocumentStats(markdown);
        if (docStats) {
            docStats.textContent = `${stats.words} words • ${stats.chars} chars • ${stats.lines} lines`;
        }
    }

    function setView(view) {
        currentView = view;
        workspace.className = `workspace-grid view-${view}`;
        viewBtns.forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.view === view);
        });
        const showRaw = view === "html";
        htmlPreview.hidden = showRaw;
        rawHtmlOutput.hidden = !showRaw;
        if (previewHeading) {
            previewHeading.textContent = showRaw ? "Raw HTML Output" : "Rendered Preview";
        }
    }

    function downloadFile(content, filename, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    viewBtns.forEach((btn) => {
        btn.addEventListener("click", () => setView(btn.dataset.view || "split"));
    });

    mdInput.addEventListener("input", render);

    resetSampleBtn?.addEventListener("click", () => {
        mdInput.value = DEFAULT_MARKDOWN;
        render();
    });

    copyHtmlBtn?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(lastHtml);
            copyHtmlBtn.textContent = "Copied!";
            setTimeout(() => {
                copyHtmlBtn.textContent = "Copy HTML";
            }, 1200);
        } catch {
            copyHtmlBtn.textContent = "Select & Copy";
        }
    });

    downloadHtmlBtn?.addEventListener("click", () => {
        const standalone = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<title>Exported Markdown</title>\n</head>\n<body>\n${lastHtml}\n</body>\n</html>\n`;
        downloadFile(standalone, "document.html", "text/html;charset=utf-8");
    });

    downloadMdBtn?.addEventListener("click", () => {
        downloadFile(mdInput.value, "document.md", "text/markdown;charset=utf-8");
    });

    mdInput.value = DEFAULT_MARKDOWN;
    setView(currentView);
    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
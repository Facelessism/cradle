const MIME_TO_EXT = Object.freeze({
    "image/webp": "webp",
    "image/jpeg": "jpg",
    "image/png": "png",
});

function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB"];
    const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    const val = bytes / Math.pow(1024, idx);
    return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function init() {
    const dropZone = document.getElementById("drop-zone");
    const fileInput = document.getElementById("file-input");
    const formatSelect = document.getElementById("format-select");
    const qualityRange = document.getElementById("quality-range");
    const qualityVal = document.getElementById("quality-val");
    const maxWidthInput = document.getElementById("max-width-input");
    const bgColorInput = document.getElementById("bg-color-input");
    const downloadBtn = document.getElementById("download-btn");
    const resetBtn = document.getElementById("reset-btn");
    const statusBanner = document.getElementById("status-banner");
    const metricsStrip = document.getElementById("metrics-strip");
    const previewGrid = document.getElementById("preview-grid");
    const statOrigSize = document.getElementById("stat-orig-size");
    const statConvSize = document.getElementById("stat-conv-size");
    const statSavings = document.getElementById("stat-savings");
    const statDims = document.getElementById("stat-dims");
    const origBadge = document.getElementById("orig-badge");
    const convBadge = document.getElementById("conv-badge");
    const origPreview = document.getElementById("orig-preview");
    const convPreview = document.getElementById("conv-preview");

    if (!dropZone || !fileInput || !formatSelect || !qualityRange) return;

    let sourceFile = null;
    let sourceImage = null;
    let origObjectUrl = null;
    let convObjectUrl = null;
    let convertedBlob = null;

    function revokeUrls() {
        if (origObjectUrl) {
            URL.revokeObjectURL(origObjectUrl);
            origObjectUrl = null;
        }
        if (convObjectUrl) {
            URL.revokeObjectURL(convObjectUrl);
            convObjectUrl = null;
        }
    }

    function clearState() {
        revokeUrls();
        sourceFile = null;
        sourceImage = null;
        convertedBlob = null;
        fileInput.value = "";
        downloadBtn.disabled = true;
        resetBtn.disabled = true;
        metricsStrip.hidden = true;
        previewGrid.hidden = true;
        statusBanner.textContent = "Waiting for an image file.";
    }

    function convertImage() {
        if (!sourceImage || !sourceFile) return;

        const mime = formatSelect.value;
        const quality = Number(qualityRange.value) / 100;
        const maxWidth = Math.max(0, Math.floor(Number(maxWidthInput.value) || 0));
        const isLossless = mime === "image/png";

        qualityRange.disabled = isLossless;
        bgColorInput.disabled = mime !== "image/jpeg";

        let targetW = sourceImage.naturalWidth;
        let targetH = sourceImage.naturalHeight;
        if (maxWidth > 0 && targetW > maxWidth) {
            const ratio = maxWidth / targetW;
            targetW = maxWidth;
            targetH = Math.max(1, Math.round(targetH * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        if (mime === "image/jpeg") {
            ctx.fillStyle = bgColorInput.value || "#ffffff";
            ctx.fillRect(0, 0, targetW, targetH);
        }

        ctx.drawImage(sourceImage, 0, 0, targetW, targetH);

        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    statusBanner.textContent = `Conversion to ${mime} failed in this browser.`;
                    return;
                }
                if (convObjectUrl) URL.revokeObjectURL(convObjectUrl);
                convertedBlob = blob;
                convObjectUrl = URL.createObjectURL(blob);
                convPreview.src = convObjectUrl;

                const origSize = sourceFile.size;
                const convSize = blob.size;
                const deltaPct = origSize > 0 ? ((convSize - origSize) / origSize) * 100 : 0;

                statOrigSize.textContent = formatBytes(origSize);
                statConvSize.textContent = formatBytes(convSize);
                statSavings.textContent =
                    deltaPct <= 0
                        ? `${deltaPct.toFixed(1)}% smaller`
                        : `+${deltaPct.toFixed(1)}% larger`;
                statDims.textContent = `${targetW} × ${targetH}`;
                origBadge.textContent = `${sourceFile.type || "image"} • ${sourceImage.naturalWidth}×${sourceImage.naturalHeight}`;
                convBadge.textContent = `${mime} • ${targetW}×${targetH}`;

                downloadBtn.disabled = false;
                resetBtn.disabled = false;
                metricsStrip.hidden = false;
                previewGrid.hidden = false;
                statusBanner.textContent = `Converted "${sourceFile.name}" to ${MIME_TO_EXT[mime].toUpperCase()} locally.`;
            },
            mime,
            isLossless ? undefined : quality
        );
    }

    function loadFile(file) {
        if (!file || !file.type.startsWith("image/")) {
            statusBanner.textContent = "Please select a valid image file.";
            return;
        }

        revokeUrls();
        sourceFile = file;
        origObjectUrl = URL.createObjectURL(file);

        const img = new Image();
        img.onload = () => {
            sourceImage = img;
            origPreview.src = origObjectUrl;
            convertImage();
        };
        img.onerror = () => {
            statusBanner.textContent = "Could not decode the selected image file.";
        };
        img.src = origObjectUrl;
    }

    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInput.click();
        }
    });

    fileInput.addEventListener("change", () => {
        const file = fileInput.files?.[0];
        if (file) loadFile(file);
    });

    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("is-dragover");
    });
    dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("is-dragover");
    });
    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("is-dragover");
        const file = e.dataTransfer?.files?.[0];
        if (file) loadFile(file);
    });

    formatSelect.addEventListener("change", convertImage);
    qualityRange.addEventListener("input", () => {
        qualityVal.textContent = `${qualityRange.value}%`;
        convertImage();
    });
    maxWidthInput.addEventListener("change", convertImage);
    bgColorInput.addEventListener("input", convertImage);

    downloadBtn.addEventListener("click", () => {
        if (!convertedBlob || !sourceFile) return;
        const ext = MIME_TO_EXT[formatSelect.value] || "webp";
        const baseName = sourceFile.name.replace(/\.[^.]+$/, "");
        const link = document.createElement("a");
        link.href = convObjectUrl;
        link.download = `${baseName}.${ext}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    resetBtn.addEventListener("click", clearState);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
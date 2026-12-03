import { stripImageMetadata } from "./metadataCleaner.js";

function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildSyntheticExifJpeg() {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 100;
    const ctx = canvas.getContext("2d");
    if (ctx) {
        ctx.fillStyle = "#0ea5e9";
        ctx.fillRect(0, 0, 160, 100);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 14px sans-serif";
        ctx.fillText("Sample JPEG + EXIF", 14, 54);
    }

    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    const base64 = dataUrl.split(",")[1];
    const binary = atob(base64);
    const cleanJpeg = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        cleanJpeg[i] = binary.charCodeAt(i);
    }

    const exifPayload = new TextEncoder().encode(
        "Exif\0\0MM\0*\0\0\0\x08GPSLatitude=18.5204N;Camera=PixelTest"
    );
    const app1Length = exifPayload.length + 2;
    const app1Segment = new Uint8Array(2 + app1Length);
    app1Segment[0] = 0xff;
    app1Segment[1] = 0xe1;
    app1Segment[2] = (app1Length >> 8) & 0xff;
    app1Segment[3] = app1Length & 0xff;
    app1Segment.set(exifPayload, 4);

    const commentPayload = new TextEncoder().encode("Created by Cradle Test Generator");
    const comLength = commentPayload.length + 2;
    const comSegment = new Uint8Array(2 + comLength);
    comSegment[0] = 0xff;
    comSegment[1] = 0xfe;
    comSegment[2] = (comLength >> 8) & 0xff;
    comSegment[3] = comLength & 0xff;
    comSegment.set(commentPayload, 4);

    const combined = new Uint8Array(
        2 + app1Segment.length + comSegment.length + (cleanJpeg.length - 2)
    );
    combined.set(cleanJpeg.subarray(0, 2), 0);
    combined.set(app1Segment, 2);
    combined.set(comSegment, 2 + app1Segment.length);
    combined.set(cleanJpeg.subarray(2), 2 + app1Segment.length + comSegment.length);

    return combined;
}

function init() {
    const dropZone = document.getElementById("drop-zone");
    const fileInput = document.getElementById("file-input");
    const stripAllToggle = document.getElementById("strip-all-app-toggle");
    const sampleBtn = document.getElementById("sample-jpeg-btn");
    const statusBanner = document.getElementById("status-banner");
    const resultsGrid = document.getElementById("results-grid");
    const statMethod = document.getElementById("stat-method");
    const statOriginal = document.getElementById("stat-original");
    const statCleaned = document.getElementById("stat-cleaned");
    const segmentsList = document.getElementById("segments-list");
    const previewImg = document.getElementById("preview-img");
    const downloadBtn = document.getElementById("download-btn");

    if (!dropZone || !fileInput || !statusBanner || !resultsGrid) return;

    let currentBuffer = null;
    let currentFileName = "image";
    let currentOutputBlob = null;
    let currentOutputName = "cleaned-image.jpg";
    let currentPreviewUrl = null;

    function renderSegments(segments) {
        segmentsList.replaceChildren();

        if (segments.length === 0) {
            const empty = document.createElement("div");
            empty.className = "segment-item";
            empty.textContent = "No embedded EXIF, XMP, or comment segments were detected.";
            segmentsList.appendChild(empty);
            return;
        }

        for (const seg of segments) {
            const item = document.createElement("div");
            item.className = "segment-item";

            const top = document.createElement("div");
            top.className = "segment-top";

            const typeEl = document.createElement("span");
            typeEl.className = "segment-type";
            typeEl.textContent = `${seg.type} — ${seg.category}`;

            const sizeEl = document.createElement("span");
            sizeEl.className = "segment-size";
            sizeEl.textContent = `Removed ${formatBytes(seg.totalLength)}`;

            top.append(typeEl, sizeEl);
            item.appendChild(top);

            if (seg.preview) {
                const previewEl = document.createElement("div");
                previewEl.className = "segment-preview";
                previewEl.textContent = `Payload preview: ${seg.preview}`;
                item.appendChild(previewEl);
            }

            segmentsList.appendChild(item);
        }
    }

    async function processCurrentBuffer() {
        if (!currentBuffer) return;

        try {
            const result = await stripImageMetadata(currentBuffer, {
                stripAllApp: Boolean(stripAllToggle?.checked),
            });

            statusBanner.classList.remove("is-error");
            statusBanner.classList.add("is-ok");
            statusBanner.textContent =
                result.removedSegments.length > 0
                    ? `Stripped ${result.removedSegments.length} metadata segment(s) (${formatBytes(
                        result.bytesRemoved
                    )} removed).`
                    : "Image sanitized cleanly (no sensitive metadata headers remained).";

            statMethod.textContent =
                result.method === "binary-segment-strip"
                    ? "Lossless JPEG Binary"
                    : "Canvas Re-encode";
            statOriginal.textContent = formatBytes(result.originalBytes);
            statCleaned.textContent = formatBytes(result.cleanedBytes);

            renderSegments(result.removedSegments);

            if (currentPreviewUrl) {
                URL.revokeObjectURL(currentPreviewUrl);
            }
            currentOutputBlob = result.blob;
            currentOutputName = `${currentFileName}-clean.${result.extension}`;
            currentPreviewUrl = URL.createObjectURL(result.blob);
            previewImg.src = currentPreviewUrl;

            resultsGrid.hidden = false;
        } catch (err) {
            statusBanner.classList.remove("is-ok");
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
            resultsGrid.hidden = true;
        }
    }

    async function handleFile(file) {
        if (!file) return;
        currentFileName = file.name.replace(/\.[^.]+$/, "") || "sanitized";
        const arrayBuffer = await file.arrayBuffer();
        currentBuffer = new Uint8Array(arrayBuffer);
        await processCurrentBuffer();
    }

    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInput.click();
        }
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
        if (file) handleFile(file);
    });

    fileInput.addEventListener("change", () => {
        const file = fileInput.files?.[0];
        if (file) handleFile(file);
    });

    stripAllToggle?.addEventListener("change", () => {
        if (currentBuffer) processCurrentBuffer();
    });

    sampleBtn?.addEventListener("click", async () => {
        currentFileName = "synthetic-exif-sample";
        currentBuffer = buildSyntheticExifJpeg();
        await processCurrentBuffer();
    });

    downloadBtn?.addEventListener("click", () => {
        if (!currentOutputBlob) return;
        const url = URL.createObjectURL(currentOutputBlob);
        const link = document.createElement("a");
        link.href = url;
        link.download = currentOutputName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
import {
    encodeQrMatrix,
    renderQrSvgMarkup,
} from "./qrEncoder.js";

function paintQrCanvas(canvas, qrResult, showAnatomy) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const quietZone = 4;
    const totalModules = qrResult.size + quietZone * 2;
    const cellPx = Math.floor(340 / totalModules);
    const actualDim = totalModules * cellPx;

    canvas.width = actualDim;
    canvas.height = actualDim;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, actualDim, actualDim);

    for (let r = 0; r < qrResult.size; r += 1) {
        for (let c = 0; c < qrResult.size; c += 1) {
            const dark = qrResult.modules[r][c] === 1;
            const role = qrResult.roles[r][c];
            const x = (c + quietZone) * cellPx;
            const y = (r + quietZone) * cellPx;

            if (!showAnatomy) {
                if (dark) {
                    ctx.fillStyle = "#0f172a";
                    ctx.fillRect(x, y, cellPx, cellPx);
                }
                continue;
            }

            if (role === "finder" || role === "alignment") {
                ctx.fillStyle = dark ? "#0284c7" : "#e0f2fe";
            } else if (role === "timing" || role === "format" || role === "dark-module") {
                ctx.fillStyle = dark ? "#d97706" : "#fef3c7";
            } else if (role === "ecc") {
                ctx.fillStyle = dark ? "#be123c" : "#ffe4e6";
            } else {
                ctx.fillStyle = dark ? "#0f172a" : "#f8fafc";
            }

            ctx.fillRect(x, y, cellPx, cellPx);
        }
    }
}

function init() {
    const qrCanvas = document.getElementById("qr-canvas");
    const matrixBadge = document.getElementById("matrix-badge");
    const anatomyToggle = document.getElementById("anatomy-toggle");
    const anatomyLegend = document.getElementById("anatomy-legend");
    const downloadSvgBtn = document.getElementById("download-svg-btn");
    const downloadPngBtn = document.getElementById("download-png-btn");
    const textInput = document.getElementById("qr-text-input");
    const eccSelect = document.getElementById("ecc-select");
    const maskSelect = document.getElementById("mask-select");
    const statusBanner = document.getElementById("qr-status");
    const metricsList = document.getElementById("qr-metrics");
    const maskScoresGrid = document.getElementById("mask-scores-grid");

    if (!qrCanvas || !textInput || !eccSelect || !maskSelect) return;

    let currentResult = null;

    function render() {
        try {
            const forcedMask = maskSelect.value === "auto" ? null : Number(maskSelect.value);
            const result = encodeQrMatrix(textInput.value, {
                eccLevel: eccSelect.value,
                maskId: forcedMask,
            });
            currentResult = result;

            const showAnatomy = Boolean(anatomyToggle?.checked);
            if (anatomyLegend) {
                anatomyLegend.hidden = !showAnatomy;
            }

            paintQrCanvas(qrCanvas, result, showAnatomy);

            if (matrixBadge) {
                matrixBadge.textContent = `v${result.version} • ${result.size}×${result.size} • Mask ${result.maskId}`;
            }

            statusBanner.classList.remove("is-error");
            statusBanner.textContent = `Encoded ${result.byteLength} UTF-8 byte(s) into QR Version ${result.version}-${result.eccLevel} (Penalty ${result.penaltyScore}).`;

            if (metricsList) {
                metricsList.replaceChildren();
                const tiles = [
                    ["Symbol Version", `Version ${result.version} (${result.size}×${result.size})`],
                    ["Error Correction", `Level ${result.eccLevel}`],
                    ["Data Codewords", `${result.dataCodewordsCount} bytes`],
                    ["Reed-Solomon ECC", `${result.eccCodewordsCount} parity bytes`],
                ];
                for (const [label, val] of tiles) {
                    const tile = document.createElement("div");
                    tile.className = "metric-tile";
                    const dt = document.createElement("dt");
                    dt.textContent = label;
                    const dd = document.createElement("dd");
                    dd.textContent = val;
                    tile.append(dt, dd);
                    metricsList.appendChild(tile);
                }
            }

            if (maskScoresGrid) {
                maskScoresGrid.replaceChildren();
                for (const entry of result.maskScores) {
                    const chip = document.createElement("div");
                    chip.className = "mask-chip";
                    if (entry.maskId === result.maskId) {
                        chip.classList.add("is-selected");
                    }
                    chip.textContent = `M${entry.maskId}: ${entry.penalty}`;
                    maskScoresGrid.appendChild(chip);
                }
            }
        } catch (err) {
            currentResult = null;
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
            if (metricsList) metricsList.replaceChildren();
            if (maskScoresGrid) maskScoresGrid.replaceChildren();
        }
    }

    textInput.addEventListener("input", render);
    eccSelect.addEventListener("change", render);
    maskSelect.addEventListener("change", render);
    anatomyToggle?.addEventListener("change", render);

    downloadSvgBtn?.addEventListener("click", () => {
        if (!currentResult) return;
        const svg = renderQrSvgMarkup(currentResult, { quietZone: 4, moduleSize: 10 });
        const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `cradle-qr-v${currentResult.version}-${currentResult.eccLevel}.svg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    downloadPngBtn?.addEventListener("click", () => {
        if (!currentResult) return;
        paintQrCanvas(qrCanvas, currentResult, false);
        qrCanvas.toBlob((blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `cradle-qr-v${currentResult.version}-${currentResult.eccLevel}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            if (anatomyToggle?.checked) {
                paintQrCanvas(qrCanvas, currentResult, true);
            }
        }, "image/png");
    });

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
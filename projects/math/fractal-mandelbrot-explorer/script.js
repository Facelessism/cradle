import {
    pixelToComplex,
    renderScanlineBand,
} from "./fractalMath.js";

const DEFAULT_VIEWPORT = Object.freeze({
    centerRe: -0.5,
    centerIm: 0.0,
    zoom: 1.0,
});

function init() {
    const canvas = document.getElementById("fractal-canvas");
    const modeSelect = document.getElementById("fractal-mode");
    const juliaPanel = document.getElementById("julia-panel");
    const juliaReRange = document.getElementById("julia-re");
    const juliaReVal = document.getElementById("julia-re-val");
    const juliaImRange = document.getElementById("julia-im");
    const juliaImVal = document.getElementById("julia-im-val");
    const iterRange = document.getElementById("iterations-range");
    const iterVal = document.getElementById("iterations-val");
    const paletteSelect = document.getElementById("palette-select");
    const zoomInBtn = document.getElementById("zoom-in-btn");
    const zoomOutBtn = document.getElementById("zoom-out-btn");
    const resetViewBtn = document.getElementById("reset-view-btn");
    const exportPngBtn = document.getElementById("export-png-btn");
    const coordReadout = document.getElementById("coord-readout");
    const zoomReadout = document.getElementById("zoom-readout");
    const engineBadge = document.getElementById("engine-badge");
    const landmarkButtons = document.querySelectorAll(".chip[data-re]");

    if (!canvas || !modeSelect || !iterRange || !paletteSelect) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const viewport = { ...DEFAULT_VIEWPORT };
    let currentJobId = 0;
    let fallbackTimer = null;
    let worker = null;
    let usingWorker = false;

    function paintBand(startY, endY, width, rgbaBuffer) {
        const rowCount = endY - startY;
        if (rowCount <= 0) return;
        const clamped = new Uint8ClampedArray(rgbaBuffer);
        const imgData = new ImageData(clamped, width, rowCount);
        ctx.putImageData(imgData, 0, startY);
    }

    function enableMainThreadFallback(reason) {
        usingWorker = false;
        if (worker) {
            try {
                worker.terminate();
            } catch {
                // Ignore worker termination errors
            }
            worker = null;
        }
        if (engineBadge) {
            engineBadge.textContent = reason || "Main-Thread Fallback";
        }
    }

    if (typeof Worker !== "undefined") {
        try {
            worker = new Worker(new URL("./fractalWorker.js", import.meta.url), {
                type: "module",
            });
            usingWorker = true;
            if (engineBadge) {
                engineBadge.textContent = "Web Worker (Scanline)";
            }

            worker.addEventListener("message", (event) => {
                const msg = event.data;
                if (!msg || msg.type !== "band" || msg.jobId !== currentJobId) {
                    return;
                }
                paintBand(msg.startY, msg.endY, msg.width, msg.buffer);
                if (engineBadge) {
                    engineBadge.textContent = msg.done
                        ? "Web Worker (Complete)"
                        : `Web Worker (${Math.round((msg.endY / canvas.height) * 100)}%)`;
                }
            });

            worker.addEventListener("error", () => {
                enableMainThreadFallback("Main-Thread Fallback");
                scheduleRender();
            });
        } catch {
            enableMainThreadFallback("Main-Thread Fallback");
        }
    } else {
        enableMainThreadFallback("Main-Thread Fallback");
    }

    function updateTelemetry() {
        if (coordReadout) {
            const sign = viewport.centerIm >= 0 ? "+" : "-";
            coordReadout.textContent = `Center: ${viewport.centerRe.toFixed(6)} ${sign} ${Math.abs(
                viewport.centerIm
            ).toFixed(6)}i`;
        }
        if (zoomReadout) {
            zoomReadout.textContent = `Zoom: ${viewport.zoom >= 1000 ? viewport.zoom.toExponential(2) : viewport.zoom.toFixed(2)}×`;
        }
    }

    function renderOnMainThreadProgressive(jobId, payload) {
        if (fallbackTimer !== null) {
            cancelAnimationFrame(fallbackTimer);
            fallbackTimer = null;
        }

        const bandHeight = 24;
        let startY = 0;

        function step() {
            if (jobId !== currentJobId) return;
            const endY = Math.min(payload.height, startY + bandHeight);
            const rgba = renderScanlineBand({
                ...payload,
                startY,
                endY,
            });
            paintBand(startY, endY, payload.width, rgba.buffer);
            startY = endY;

            if (startY < payload.height) {
                if (engineBadge) {
                    engineBadge.textContent = `Main-Thread (${Math.round((startY / payload.height) * 100)}%)`;
                }
                fallbackTimer = requestAnimationFrame(step);
            } else if (engineBadge) {
                engineBadge.textContent = "Main-Thread (Complete)";
            }
        }

        fallbackTimer = requestAnimationFrame(step);
    }

    function scheduleRender() {
        currentJobId += 1;
        const jobId = currentJobId;
        updateTelemetry();

        const payload = {
            type: "render",
            jobId,
            width: canvas.width,
            height: canvas.height,
            viewport: { ...viewport },
            maxIterations: Number(iterRange.value) || 160,
            mode: modeSelect.value,
            juliaRe: Number(juliaReRange?.value ?? -0.7269),
            juliaIm: Number(juliaImRange?.value ?? 0.1889),
            palette: paletteSelect.value,
            bandHeight: 24,
        };

        if (usingWorker && worker) {
            worker.postMessage(payload);
        } else {
            renderOnMainThreadProgressive(jobId, payload);
        }
    }

    function zoomAtPixel(px, py, factor) {
        const targetBefore = pixelToComplex(
            px,
            py,
            canvas.width,
            canvas.height,
            viewport
        );
        viewport.zoom = Math.max(0.5, Math.min(1e12, viewport.zoom * factor));
        const targetAfter = pixelToComplex(
            px,
            py,
            canvas.width,
            canvas.height,
            viewport
        );

        viewport.centerRe += targetBefore.re - targetAfter.re;
        viewport.centerIm += targetBefore.im - targetAfter.im;
        scheduleRender();
    }

    let isDragging = false;
    let dragStart = null;
    let movedDuringDrag = false;

    canvas.addEventListener("pointerdown", (e) => {
        isDragging = true;
        movedDuringDrag = false;
        dragStart = {
            x: e.clientX,
            y: e.clientY,
            centerRe: viewport.centerRe,
            centerIm: viewport.centerIm,
        };
        canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
        if (!isDragging || !dragStart) return;
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
            movedDuringDrag = true;
        }

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        const spanY = 3.0 / viewport.zoom;
        const spanX = spanY * (canvas.width / canvas.height);

        viewport.centerRe = dragStart.centerRe - ((dx * scaleX) / canvas.width) * spanX;
        viewport.centerIm = dragStart.centerIm + ((dy * scaleY) / canvas.height) * spanY;
        scheduleRender();
    });

    canvas.addEventListener("pointerup", (e) => {
        if (isDragging) {
            isDragging = false;
            canvas.releasePointerCapture(e.pointerId);
        }
        if (!movedDuringDrag) {
            const rect = canvas.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
            const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
            zoomAtPixel(px, py, e.shiftKey ? 0.5 : 2.0);
        }
    });

    canvas.addEventListener(
        "wheel",
        (e) => {
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
            const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
            const factor = e.deltaY < 0 ? 1.4 : 1 / 1.4;
            zoomAtPixel(px, py, factor);
        },
        { passive: false }
    );

    modeSelect.addEventListener("change", () => {
        const isJulia = modeSelect.value === "julia";
        if (juliaPanel) {
            juliaPanel.hidden = !isJulia;
        }
        viewport.centerRe = isJulia ? 0.0 : DEFAULT_VIEWPORT.centerRe;
        viewport.centerIm = 0.0;
        viewport.zoom = 1.0;
        scheduleRender();
    });

    juliaReRange?.addEventListener("input", () => {
        if (juliaReVal) juliaReVal.textContent = Number(juliaReRange.value).toFixed(4);
        scheduleRender();
    });

    juliaImRange?.addEventListener("input", () => {
        if (juliaImVal) juliaImVal.textContent = Number(juliaImRange.value).toFixed(4);
        scheduleRender();
    });

    iterRange.addEventListener("input", () => {
        if (iterVal) iterVal.textContent = iterRange.value;
        scheduleRender();
    });

    paletteSelect.addEventListener("change", scheduleRender);

    zoomInBtn?.addEventListener("click", () => {
        zoomAtPixel(canvas.width / 2, canvas.height / 2, 2.0);
    });

    zoomOutBtn?.addEventListener("click", () => {
        zoomAtPixel(canvas.width / 2, canvas.height / 2, 0.5);
    });

    resetViewBtn?.addEventListener("click", () => {
        viewport.centerRe =
            modeSelect.value === "julia" ? 0.0 : DEFAULT_VIEWPORT.centerRe;
        viewport.centerIm = DEFAULT_VIEWPORT.centerIm;
        viewport.zoom = DEFAULT_VIEWPORT.zoom;
        scheduleRender();
    });

    exportPngBtn?.addEventListener("click", () => {
        canvas.toBlob((blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `cradle-${modeSelect.value}-fractal.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, "image/png");
    });

    landmarkButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            modeSelect.value = "mandelbrot";
            if (juliaPanel) juliaPanel.hidden = true;
            viewport.centerRe = Number(btn.dataset.re);
            viewport.centerIm = Number(btn.dataset.im);
            viewport.zoom = Number(btn.dataset.zoom);
            scheduleRender();
        });
    });

    scheduleRender();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
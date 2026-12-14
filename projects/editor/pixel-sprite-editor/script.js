import {
    createPixelGrid,
    clonePixelGrid,
    setPixelImmutable,
    scanlineFloodFill,
    flipGridHorizontal,
    flipGridVertical,
    rotateGrid90Clockwise,
    packSpriteSheet,
    createScopedSpriteStore,
} from "./spriteBuffer.js";

function paintCheckerboard(ctx, width, height, tileSize) {
    for (let y = 0; y < height; y += tileSize) {
        for (let x = 0; x < width; x += tileSize) {
            const dark = ((x / tileSize + y / tileSize) & 1) === 0;
            ctx.fillStyle = dark ? "#0f172a" : "#1e293b";
            ctx.fillRect(x, y, tileSize, tileSize);
        }
    }
}

function renderGridToCanvas(canvas, grid, options = {}) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = grid.length;
    const cellPx = canvas.width / size;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (options.checkerboard) {
        paintCheckerboard(ctx, canvas.width, canvas.height, Math.max(8, cellPx / 2));
    }

    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
            const color = grid[r][c];
            if (color) {
                ctx.fillStyle = color;
                ctx.fillRect(c * cellPx, r * cellPx, cellPx, cellPx);
            }
        }
    }

    if (options.showGridLines) {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= size; i += 1) {
            ctx.moveTo(i * cellPx, 0);
            ctx.lineTo(i * cellPx, canvas.height);
            ctx.moveTo(0, i * cellPx);
            ctx.lineTo(canvas.width, i * cellPx);
        }
        ctx.stroke();
    }
}

function init() {
    const store = createScopedSpriteStore();
    let state = store.load();

    const editorCanvas = document.getElementById("editor-canvas");
    const previewCanvas = document.getElementById("preview-canvas");
    const toolBtns = document.querySelectorAll(".tool-btn[data-tool]");
    const mirrorXToggle = document.getElementById("mirror-x-toggle");
    const mirrorYToggle = document.getElementById("mirror-y-toggle");
    const flipHBtn = document.getElementById("flip-h-btn");
    const flipVBtn = document.getElementById("flip-v-btn");
    const rotateBtn = document.getElementById("rotate-btn");
    const paletteGrid = document.getElementById("palette-grid");
    const customPicker = document.getElementById("custom-color-picker");
    const gridSizeSelect = document.getElementById("grid-size-select");
    const undoBtn = document.getElementById("undo-btn");
    const redoBtn = document.getElementById("redo-btn");
    const clearFrameBtn = document.getElementById("clear-frame-btn");
    const addFrameBtn = document.getElementById("add-frame-btn");
    const dupFrameBtn = document.getElementById("dup-frame-btn");
    const delFrameBtn = document.getElementById("del-frame-btn");
    const framesStrip = document.getElementById("frames-strip");
    const exportPngBtn = document.getElementById("export-png-btn");
    const exportJsonBtn = document.getElementById("export-json-btn");
    const fpsRange = document.getElementById("fps-range");
    const fpsVal = document.getElementById("fps-val");
    const animToggleBtn = document.getElementById("anim-toggle-btn");
    const atlasReadout = document.getElementById("atlas-readout");

    if (!editorCanvas || !previewCanvas || !paletteGrid || !framesStrip) return;

    let activeTool = "pencil";
    let undoStack = [];
    let redoStack = [];
    let isDrawing = false;
    let previewFrameIdx = 0;
    let isPlaying = true;
    let animTimer = null;

    function getActiveFrame() {
        return state.frames[state.activeFrameIndex];
    }

    function pushUndoSnapshot() {
        undoStack.push(clonePixelGrid(getActiveFrame()));
        if (undoStack.length > 40) undoStack.shift();
        redoStack = [];
    }

    function commitFrame(nextGrid) {
        state.frames[state.activeFrameIndex] = nextGrid;
        store.save(state);
        renderAll();
    }

    function renderPalette() {
        paletteGrid.replaceChildren();
        for (const hex of state.palette) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "swatch-btn";
            if (hex.toLowerCase() === state.activeColor.toLowerCase()) {
                btn.classList.add("is-active");
            }
            btn.style.backgroundColor = hex;
            btn.setAttribute("aria-label", `Select color ${hex}`);
            btn.addEventListener("click", () => {
                state.activeColor = hex;
                if (customPicker) customPicker.value = hex;
                store.save(state);
                renderPalette();
            });
            paletteGrid.appendChild(btn);
        }
    }

    function renderFramesStrip() {
        framesStrip.replaceChildren();
        state.frames.forEach((frameGrid, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "frame-thumb";
            if (idx === state.activeFrameIndex) {
                btn.classList.add("is-active");
            }

            const thumbCanvas = document.createElement("canvas");
            thumbCanvas.width = 48;
            thumbCanvas.height = 48;
            renderGridToCanvas(thumbCanvas, frameGrid, {
                checkerboard: true,
                showGridLines: false,
            });

            const lbl = document.createElement("span");
            lbl.textContent = `#${idx + 1}`;
            btn.append(thumbCanvas, lbl);

            btn.addEventListener("click", () => {
                state.activeFrameIndex = idx;
                undoStack = [];
                redoStack = [];
                store.save(state);
                renderAll();
            });

            framesStrip.appendChild(btn);
        });
    }

    function renderAll() {
        if (gridSizeSelect) gridSizeSelect.value = String(state.size);
        if (mirrorXToggle) mirrorXToggle.checked = Boolean(state.mirrorX);
        if (mirrorYToggle) mirrorYToggle.checked = Boolean(state.mirrorY);
        if (customPicker) customPicker.value = state.activeColor;
        if (fpsRange) fpsRange.value = String(state.fps);
        if (fpsVal) fpsVal.textContent = `${state.fps} FPS`;

        if (undoBtn) undoBtn.disabled = undoStack.length === 0;
        if (redoBtn) redoBtn.disabled = redoStack.length === 0;
        if (delFrameBtn) delFrameBtn.disabled = state.frames.length <= 1;

        renderPalette();
        renderFramesStrip();
        renderGridToCanvas(editorCanvas, getActiveFrame(), {
            checkerboard: true,
            showGridLines: true,
        });

        const previewGrid =
            state.frames[previewFrameIdx % state.frames.length] || getActiveFrame();
        renderGridToCanvas(previewCanvas, previewGrid, {
            checkerboard: true,
            showGridLines: false,
        });

        if (atlasReadout) {
            const packed = packSpriteSheet(state.frames, { padding: 0 });
            atlasReadout.textContent = JSON.stringify(
                { meta: packed.meta, frames: packed.atlas.frames },
                null,
                2
            );
        }
    }

    function applyToolAt(x, y) {
        const current = getActiveFrame();
        if (activeTool === "eyedropper") {
            const picked = current[y]?.[x];
            if (picked) {
                state.activeColor = picked;
                store.save(state);
                renderPalette();
            }
            return;
        }

        if (activeTool === "fill") {
            const filled = scanlineFloodFill(current, x, y, state.activeColor);
            commitFrame(filled);
            return;
        }

        const paintColor = activeTool === "eraser" ? null : state.activeColor;
        const updated = setPixelImmutable(current, x, y, paintColor, {
            mirrorX: state.mirrorX,
            mirrorY: state.mirrorY,
        });
        commitFrame(updated);
    }

    function pointerToCoords(e) {
        const rect = editorCanvas.getBoundingClientRect();
        const x = Math.floor(((e.clientX - rect.left) / rect.width) * state.size);
        const y = Math.floor(((e.clientY - rect.top) / rect.height) * state.size);
        return {
            x: Math.max(0, Math.min(state.size - 1, x)),
            y: Math.max(0, Math.min(state.size - 1, y)),
        };
    }

    editorCanvas.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (activeTool !== "eyedropper") {
            pushUndoSnapshot();
        }
        isDrawing = true;
        editorCanvas.setPointerCapture(e.pointerId);
        const { x, y } = pointerToCoords(e);
        applyToolAt(x, y);
    });

    editorCanvas.addEventListener("pointermove", (e) => {
        if (!isDrawing || activeTool === "fill" || activeTool === "eyedropper") return;
        const { x, y } = pointerToCoords(e);
        applyToolAt(x, y);
    });

    editorCanvas.addEventListener("pointerup", (e) => {
        if (isDrawing) {
            isDrawing = false;
            editorCanvas.releasePointerCapture(e.pointerId);
        }
    });

    toolBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            activeTool = btn.dataset.tool || "pencil";
            toolBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        });
    });

    mirrorXToggle?.addEventListener("change", () => {
        state.mirrorX = Boolean(mirrorXToggle.checked);
        store.save(state);
    });

    mirrorYToggle?.addEventListener("change", () => {
        state.mirrorY = Boolean(mirrorYToggle.checked);
        store.save(state);
    });

    flipHBtn?.addEventListener("click", () => {
        pushUndoSnapshot();
        commitFrame(flipGridHorizontal(getActiveFrame()));
    });

    flipVBtn?.addEventListener("click", () => {
        pushUndoSnapshot();
        commitFrame(flipGridVertical(getActiveFrame()));
    });

    rotateBtn?.addEventListener("click", () => {
        pushUndoSnapshot();
        commitFrame(rotateGrid90Clockwise(getActiveFrame()));
    });

    customPicker?.addEventListener("input", () => {
        state.activeColor = customPicker.value;
        if (!state.palette.includes(customPicker.value)) {
            state.palette[state.palette.length - 1] = customPicker.value;
        }
        store.save(state);
        renderPalette();
    });

    gridSizeSelect?.addEventListener("change", () => {
        const nextSize = Number(gridSizeSelect.value) || 16;
        state = store.reset(nextSize);
        undoStack = [];
        redoStack = [];
        previewFrameIdx = 0;
        renderAll();
    });

    undoBtn?.addEventListener("click", () => {
        if (undoStack.length === 0) return;
        redoStack.push(clonePixelGrid(getActiveFrame()));
        const prev = undoStack.pop();
        commitFrame(prev);
    });

    redoBtn?.addEventListener("click", () => {
        if (redoStack.length === 0) return;
        undoStack.push(clonePixelGrid(getActiveFrame()));
        const next = redoStack.pop();
        commitFrame(next);
    });

    clearFrameBtn?.addEventListener("click", () => {
        pushUndoSnapshot();
        commitFrame(createPixelGrid(state.size, state.size, null));
    });

    addFrameBtn?.addEventListener("click", () => {
        if (state.frames.length >= 16) return;
        state.frames.push(createPixelGrid(state.size, state.size, null));
        state.activeFrameIndex = state.frames.length - 1;
        undoStack = [];
        redoStack = [];
        store.save(state);
        renderAll();
    });

    dupFrameBtn?.addEventListener("click", () => {
        if (state.frames.length >= 16) return;
        const copy = clonePixelGrid(getActiveFrame());
        state.frames.splice(state.activeFrameIndex + 1, 0, copy);
        state.activeFrameIndex += 1;
        undoStack = [];
        redoStack = [];
        store.save(state);
        renderAll();
    });

    delFrameBtn?.addEventListener("click", () => {
        if (state.frames.length <= 1) return;
        state.frames.splice(state.activeFrameIndex, 1);
        state.activeFrameIndex = Math.max(0, state.activeFrameIndex - 1);
        undoStack = [];
        redoStack = [];
        store.save(state);
        renderAll();
    });

    function restartPreviewLoop() {
        if (animTimer !== null) {
            clearInterval(animTimer);
            animTimer = null;
        }
        if (!isPlaying) return;
        const delayMs = Math.max(40, Math.round(1000 / (state.fps || 6)));
        animTimer = setInterval(() => {
            previewFrameIdx = (previewFrameIdx + 1) % state.frames.length;
            const previewGrid = state.frames[previewFrameIdx] || getActiveFrame();
            renderGridToCanvas(previewCanvas, previewGrid, {
                checkerboard: true,
                showGridLines: false,
            });
        }, delayMs);
    }

    fpsRange?.addEventListener("input", () => {
        state.fps = Number(fpsRange.value) || 6;
        if (fpsVal) fpsVal.textContent = `${state.fps} FPS`;
        store.save(state);
        restartPreviewLoop();
    });

    animToggleBtn?.addEventListener("click", () => {
        isPlaying = !isPlaying;
        animToggleBtn.textContent = isPlaying ? "Pause Preview" : "Play Preview";
        restartPreviewLoop();
    });

    exportPngBtn?.addEventListener("click", () => {
        const packed = packSpriteSheet(state.frames, { padding: 0 });
        const scale = 8;
        const outCanvas = document.createElement("canvas");
        outCanvas.width = packed.meta.sheetWidth * scale;
        outCanvas.height = packed.meta.sheetHeight * scale;
        const outCtx = outCanvas.getContext("2d");
        if (!outCtx) return;

        for (let r = 0; r < packed.meta.sheetHeight; r += 1) {
            for (let c = 0; c < packed.meta.sheetWidth; c += 1) {
                const col = packed.compositeGrid[r][c];
                if (col) {
                    outCtx.fillStyle = col;
                    outCtx.fillRect(c * scale, r * scale, scale, scale);
                }
            }
        }

        outCanvas.toBlob((blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `cradle-spritesheet-${state.size}x${state.size}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, "image/png");
    });

    exportJsonBtn?.addEventListener("click", () => {
        const packed = packSpriteSheet(state.frames, { padding: 0 });
        const payload = JSON.stringify(
            { meta: packed.meta, frames: packed.atlas.frames },
            null,
            2
        );
        const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `cradle-spritesheet-${state.size}x${state.size}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    renderAll();
    restartPreviewLoop();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
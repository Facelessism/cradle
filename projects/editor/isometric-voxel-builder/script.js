import {
    DEFAULT_PALETTE,
    voxelKey,
    projectIso,
    screenToIsoGround,
    sortVoxelsPainterOrder,
    getVoxelListFromRecord,
    getVoxelFacePolygons,
    computeVoxelFaceColors,
    rotateVoxelMap90,
    buildPresetDiorama,
    renderDioramaSvg,
    createScopedVoxelStore,
} from "./voxelMath.js";

function drawPolygon(ctx, points, fill, stroke, lineWidth = 0.8) {
    ctx.beginPath();
    ctx.moveTo(points[0].sx, points[0].sy);
    for (let i = 1; i < points.length; i += 1) {
        ctx.lineTo(points[i].sx, points[i].sy);
    }
    ctx.closePath();
    if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
    }
    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    }
}

function init() {
    const store = createScopedVoxelStore();
    const state = store.load();

    const canvas = document.getElementById("voxel-canvas");
    const countBadge = document.getElementById("voxel-count-badge");
    const statusBanner = document.getElementById("stage-status");
    const toolBtns = document.querySelectorAll(".tool-btn[data-tool]");
    const layerRange = document.getElementById("layer-range");
    const layerVal = document.getElementById("layer-val");
    const rotateCcwBtn = document.getElementById("rotate-ccw-btn");
    const rotateCwBtn = document.getElementById("rotate-cw-btn");
    const paletteGrid = document.getElementById("palette-grid");
    const customColorInput = document.getElementById("custom-color-input");
    const presetCottageBtn = document.getElementById("preset-cottage-btn");
    const presetIslandBtn = document.getElementById("preset-island-btn");
    const clearSceneBtn = document.getElementById("clear-scene-btn");
    const exportSvgBtn = document.getElementById("export-svg-btn");
    const exportPngBtn = document.getElementById("export-png-btn");

    if (!canvas || !paletteGrid) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let activeTool = "place";
    let hoverCoord = null;

    const projOptions = {
        tileWidth: 44,
        tileHeight: 22,
        elevationStep: 24,
        originX: canvas.width / 2,
        originY: 160,
    };

    function renderPalette() {
        paletteGrid.replaceChildren();
        for (const hex of DEFAULT_PALETTE) {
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
                if (customColorInput) customColorInput.value = hex;
                store.save(state);
                renderPalette();
            });
            paletteGrid.appendChild(btn);
        }
    }

    function renderScene() {
        ctx.fillStyle = "#090e1c";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const gridSize = state.gridSize;
        const zLayer = state.activeLayer;

        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = 1;
        for (let i = 0; i <= gridSize; i += 1) {
            const a1 = projectIso(i, 0, zLayer, projOptions);
            const a2 = projectIso(i, gridSize, zLayer, projOptions);
            ctx.beginPath();
            ctx.moveTo(a1.sx, a1.sy);
            ctx.lineTo(a2.sx, a2.sy);
            ctx.stroke();

            const b1 = projectIso(0, i, zLayer, projOptions);
            const b2 = projectIso(gridSize, i, zLayer, projOptions);
            ctx.beginPath();
            ctx.moveTo(b1.sx, b1.sy);
            ctx.lineTo(b2.sx, b2.sy);
            ctx.stroke();
        }

        const sortedVoxels = sortVoxelsPainterOrder(getVoxelListFromRecord(state.voxels));
        for (const voxel of sortedVoxels) {
            const faces = getVoxelFacePolygons(voxel, projOptions);
            const colors = computeVoxelFaceColors(voxel.color);
            drawPolygon(ctx, faces.left, colors.left, colors.stroke, 0.7);
            drawPolygon(ctx, faces.right, colors.right, colors.stroke, 0.7);
            drawPolygon(ctx, faces.top, colors.top, colors.stroke, 0.7);
        }

        if (hoverCoord) {
            const { x, y } = hoverCoord;
            if (x >= 0 && y >= 0 && x < gridSize && y < gridSize) {
                const previewFaces = getVoxelFacePolygons(
                    { x, y, z: zLayer, color: state.activeColor },
                    projOptions
                );
                drawPolygon(
                    ctx,
                    previewFaces.top,
                    activeTool === "erase" ? "rgba(239,68,68,0.35)" : "rgba(56,189,248,0.3)",
                    activeTool === "erase" ? "#ef4444" : "#38bdf8",
                    1.4
                );
            }
        }

        if (countBadge) {
            countBadge.textContent = `${sortedVoxels.length} voxel${sortedVoxels.length === 1 ? "" : "s"}`;
        }
        if (layerVal) layerVal.textContent = String(state.activeLayer);
        if (layerRange) layerRange.value = String(state.activeLayer);
        if (customColorInput) customColorInput.value = state.activeColor;
    }

    function pointerToGrid(e) {
        const rect = canvas.getBoundingClientRect();
        const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
        const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
        return screenToIsoGround(sx, sy, {
            ...projOptions,
            originY: projOptions.originY - state.activeLayer * projOptions.elevationStep,
        });
    }

    canvas.addEventListener("pointermove", (e) => {
        const coord = pointerToGrid(e);
        hoverCoord = coord;
        if (statusBanner && coord.x >= 0 && coord.y >= 0 && coord.x < state.gridSize && coord.y < state.gridSize) {
            statusBanner.textContent = `Cursor: (${coord.x}, ${coord.y}, ${state.activeLayer}) • Tool: ${activeTool.toUpperCase()}`;
        }
        renderScene();
    });

    canvas.addEventListener("pointerleave", () => {
        hoverCoord = null;
        renderScene();
    });

    canvas.addEventListener("click", (e) => {
        const { x, y } = pointerToGrid(e);
        const z = state.activeLayer;
        if (x < 0 || y < 0 || x >= state.gridSize || y >= state.gridSize) return;

        const key = voxelKey(x, y, z);
        if (activeTool === "erase") {
            delete state.voxels[key];
        } else if (activeTool === "paint") {
            if (state.voxels[key]) {
                state.voxels[key] = state.activeColor;
            }
        } else {
            state.voxels[key] = state.activeColor;
        }

        store.save(state);
        renderScene();
    });

    toolBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            activeTool = btn.dataset.tool || "place";
            toolBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        });
    });

    layerRange?.addEventListener("input", () => {
        state.activeLayer = Number(layerRange.value) || 0;
        store.save(state);
        renderScene();
    });

    rotateCcwBtn?.addEventListener("click", () => {
        state.voxels = rotateVoxelMap90(state.voxels, state.gridSize, "ccw");
        store.save(state);
        renderScene();
    });

    rotateCwBtn?.addEventListener("click", () => {
        state.voxels = rotateVoxelMap90(state.voxels, state.gridSize, "cw");
        store.save(state);
        renderScene();
    });

    customColorInput?.addEventListener("input", () => {
        state.activeColor = customColorInput.value;
        store.save(state);
        renderPalette();
    });

    presetCottageBtn?.addEventListener("click", () => {
        state.voxels = buildPresetDiorama("cottage", state.gridSize);
        store.save(state);
        renderScene();
    });

    presetIslandBtn?.addEventListener("click", () => {
        state.voxels = buildPresetDiorama("island", state.gridSize);
        store.save(state);
        renderScene();
    });

    clearSceneBtn?.addEventListener("click", () => {
        state.voxels = {};
        store.save(state);
        renderScene();
    });

    exportSvgBtn?.addEventListener("click", () => {
        const svg = renderDioramaSvg(state.voxels, {
            ...projOptions,
            width: canvas.width,
            height: canvas.height,
            gridSize: state.gridSize,
        });
        const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "cradle-isometric-diorama.svg";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    exportPngBtn?.addEventListener("click", () => {
        canvas.toBlob((blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "cradle-isometric-diorama.png";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }, "image/png");
    });

    renderPalette();
    renderScene();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
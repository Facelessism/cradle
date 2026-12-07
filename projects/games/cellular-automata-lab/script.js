import {
    CellularGrid,
    PRESET_PATTERNS,
    parseRuleString,
} from "./automataGrid.js";

function renderLattice(canvas, grid) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cellW = canvas.width / grid.width;
    const cellH = canvas.height / grid.height;

    ctx.fillStyle = "#060a14";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= grid.width; x += 1) {
        ctx.moveTo(x * cellW, 0);
        ctx.lineTo(x * cellW, canvas.height);
    }
    for (let y = 0; y <= grid.height; y += 1) {
        ctx.moveTo(0, y * cellH);
        ctx.lineTo(canvas.width, y * cellH);
    }
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    for (let y = 0; y < grid.height; y += 1) {
        const rowOffset = y * grid.width;
        for (let x = 0; x < grid.width; x += 1) {
            if (grid.cells[rowOffset + x]) {
                ctx.fillRect(
                    x * cellW + 0.75,
                    y * cellH + 0.75,
                    Math.max(1, cellW - 1.5),
                    Math.max(1, cellH - 1.5)
                );
            }
        }
    }
}

function renderPopulationSparkline(canvas, history) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#060a14";
    ctx.fillRect(0, 0, w, h);

    if (history.length < 2) return;

    const maxPop = Math.max(10, ...history);
    const pad = 12;
    const plotW = w - pad * 2;
    const plotH = h - pad * 2;

    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2;
    ctx.beginPath();

    history.forEach((pop, idx) => {
        const x = pad + (idx / (history.length - 1)) * plotW;
        const y = pad + (1 - pop / maxPop) * plotH;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });

    ctx.stroke();
}

function init() {
    const caCanvas = document.getElementById("ca-canvas");
    const popCanvas = document.getElementById("pop-canvas");
    const telemetryBadge = document.getElementById("telemetry-badge");
    const playPauseBtn = document.getElementById("play-pause-btn");
    const stepBtn = document.getElementById("step-btn");
    const randomBtn = document.getElementById("random-btn");
    const clearBtn = document.getElementById("clear-btn");
    const rulePreset = document.getElementById("rule-preset");
    const ruleInput = document.getElementById("rule-input");
    const applyRuleBtn = document.getElementById("apply-rule-btn");
    const boundarySelect = document.getElementById("boundary-select");
    const speedRange = document.getElementById("speed-range");
    const speedVal = document.getElementById("speed-val");
    const rleInput = document.getElementById("rle-input");
    const stampRleBtn = document.getElementById("stamp-rle-btn");
    const statusBanner = document.getElementById("status-banner");
    const patternChips = document.querySelectorAll(".chip[data-pattern]");

    if (!caCanvas || !popCanvas || !playPauseBtn) return;

    const grid = new CellularGrid(72, 48, {
        rule: "B3/S23",
        boundary: "toroidal",
    });

    let popHistory = [];
    let timerId = null;

    function setStatus(message, isError = false) {
        if (!statusBanner) return;
        statusBanner.classList.toggle("is-error", isError);
        statusBanner.textContent = message;
    }

    function syncDisplay() {
        const pop = grid.getPopulation();
        if (telemetryBadge) {
            telemetryBadge.textContent = `Gen ${grid.generation} • Pop ${pop}`;
        }
        renderLattice(caCanvas, grid);
        renderPopulationSparkline(popCanvas, popHistory);
    }

    function advanceOneGeneration() {
        const stats = grid.step();
        popHistory.push(stats.population);
        if (popHistory.length > 240) {
            popHistory.shift();
        }
        syncDisplay();
    }

    function stopSimulation() {
        if (timerId !== null) {
            clearInterval(timerId);
            timerId = null;
        }
        playPauseBtn.textContent = "Start";
    }

    function startSimulation() {
        stopSimulation();
        playPauseBtn.textContent = "Pause";
        const fps = Number(speedRange?.value) || 18;
        timerId = setInterval(advanceOneGeneration, Math.round(1000 / fps));
    }

    function applyRuleText(rawRule) {
        try {
            const parsed = parseRuleString(rawRule);
            grid.rule = parsed;
            if (ruleInput) ruleInput.value = parsed.normalized;
            setStatus(`Active rule: ${parsed.normalized} (${grid.boundary} edges).`);
        } catch (err) {
            setStatus(err.message, true);
        }
    }

    function loadPatternRle(rleText) {
        try {
            stopSimulation();
            const decoded = grid.stampRle(rleText, { clear: true });
            if (decoded.rule) {
                const parsed = parseRuleString(decoded.rule);
                grid.rule = parsed;
                if (ruleInput) ruleInput.value = parsed.normalized;
            }
            popHistory = [grid.getPopulation()];
            syncDisplay();
            setStatus(
                `Stamped ${decoded.width}×${decoded.height} RLE pattern (${decoded.cells.length} live cells).`
            );
        } catch (err) {
            setStatus(err.message, true);
        }
    }

    playPauseBtn.addEventListener("click", () => {
        if (timerId !== null) stopSimulation();
        else startSimulation();
    });

    stepBtn?.addEventListener("click", () => {
        stopSimulation();
        advanceOneGeneration();
    });

    randomBtn?.addEventListener("click", () => {
        stopSimulation();
        grid.randomize(0.28);
        popHistory = [grid.getPopulation()];
        syncDisplay();
        setStatus("Generated random soup (28% initial density).");
    });

    clearBtn?.addEventListener("click", () => {
        stopSimulation();
        grid.clear();
        popHistory = [0];
        syncDisplay();
        setStatus("Cleared lattice.");
    });

    rulePreset?.addEventListener("change", () => {
        applyRuleText(rulePreset.value);
    });

    applyRuleBtn?.addEventListener("click", () => {
        applyRuleText(ruleInput?.value || "");
    });

    boundarySelect?.addEventListener("change", () => {
        grid.boundary = boundarySelect.value === "bounded" ? "bounded" : "toroidal";
        setStatus(`Boundary topology set to ${grid.boundary}.`);
    });

    speedRange?.addEventListener("input", () => {
        if (speedVal) speedVal.textContent = `${speedRange.value} gen/s`;
        if (timerId !== null) {
            startSimulation();
        }
    });

    patternChips.forEach((chip) => {
        chip.addEventListener("click", () => {
            const preset = PRESET_PATTERNS[chip.dataset.pattern];
            if (!preset) return;
            if (rleInput) rleInput.value = preset.rle;
            loadPatternRle(preset.rle);
        });
    });

    stampRleBtn?.addEventListener("click", () => {
        loadPatternRle(rleInput?.value || "");
    });

    let isDrawing = false;
    let drawState = 1;

    function pointerToCell(e) {
        const rect = caCanvas.getBoundingClientRect();
        const x = Math.floor(((e.clientX - rect.left) / rect.width) * grid.width);
        const y = Math.floor(((e.clientY - rect.top) / rect.height) * grid.height);
        return { x, y };
    }

    caCanvas.addEventListener("pointerdown", (e) => {
        const { x, y } = pointerToCell(e);
        isDrawing = true;
        drawState = grid.getCell(x, y) ? 0 : 1;
        grid.setCell(x, y, drawState);
        caCanvas.setPointerCapture(e.pointerId);
        syncDisplay();
    });

    caCanvas.addEventListener("pointermove", (e) => {
        if (!isDrawing) return;
        const { x, y } = pointerToCell(e);
        grid.setCell(x, y, drawState);
        syncDisplay();
    });

    caCanvas.addEventListener("pointerup", (e) => {
        if (isDrawing) {
            isDrawing = false;
            caCanvas.releasePointerCapture(e.pointerId);
        }
    });

    loadPatternRle(PRESET_PATTERNS.gosper.rle);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
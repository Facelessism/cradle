import {
    createGrid,
    setCell,
    getCell,
    stepGrid,
    stampPattern,
    randomizeGrid,
    countPopulation,
    hashGrid,
} from "./lifeEngine.js";

const ROWS = 36;
const COLS = 60;
const CELL_PX = 12;

function init() {
    const canvas = document.getElementById("life-canvas");
    const playPauseBtn = document.getElementById("play-pause-btn");
    const stepBtn = document.getElementById("step-btn");
    const randomBtn = document.getElementById("random-btn");
    const clearBtn = document.getElementById("clear-btn");
    const ruleSelect = document.getElementById("rule-select");
    const speedRange = document.getElementById("speed-range");
    const speedVal = document.getElementById("speed-val");
    const wrapToggle = document.getElementById("wrap-toggle");
    const patternBtns = document.querySelectorAll(".chip[data-pattern]");

    const statGen = document.getElementById("stat-gen");
    const statPop = document.getElementById("stat-pop");
    const statDelta = document.getElementById("stat-delta");
    const statHash = document.getElementById("stat-hash");

    if (!canvas || !playPauseBtn) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = COLS * CELL_PX;
    canvas.height = ROWS * CELL_PX;

    let grid = stampPattern(createGrid(ROWS, COLS), "gliderGun", 6, 8);
    let generation = 0;
    let lastBirths = 0;
    let lastDeaths = 0;
    let isPlaying = false;
    let timerId = null;
    let isDrawing = false;
    let drawValue = 1;
    let seed = 42;

    function draw() {
        ctx.fillStyle = "#090e1c";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
        ctx.lineWidth = 1;
        for (let c = 0; c <= COLS; c += 1) {
            ctx.beginPath();
            ctx.moveTo(c * CELL_PX, 0);
            ctx.lineTo(c * CELL_PX, canvas.height);
            ctx.stroke();
        }
        for (let r = 0; r <= ROWS; r += 1) {
            ctx.beginPath();
            ctx.moveTo(0, r * CELL_PX);
            ctx.lineTo(canvas.width, r * CELL_PX);
            ctx.stroke();
        }

        ctx.fillStyle = "#10b981";
        for (let r = 0; r < ROWS; r += 1) {
            for (let c = 0; c < COLS; c += 1) {
                if (grid.cells[r * COLS + c] === 1) {
                    ctx.fillRect(c * CELL_PX + 1, r * CELL_PX + 1, CELL_PX - 2, CELL_PX - 2);
                }
            }
        }

        if (statGen) statGen.textContent = String(generation);
        if (statPop) statPop.textContent = String(countPopulation(grid));
        if (statDelta) statDelta.textContent = `+${lastBirths} / -${lastDeaths}`;
        if (statHash) statHash.textContent = hashGrid(grid);
    }

    function advance() {
        const res = stepGrid(grid, {
            rule: ruleSelect?.value || "life",
            wrap: Boolean(wrapToggle?.checked),
        });
        grid = res.grid;
        generation += 1;
        lastBirths = res.births;
        lastDeaths = res.deaths;
        draw();
    }

    function stopLoop() {
        isPlaying = false;
        if (timerId !== null) {
            clearTimeout(timerId);
            timerId = null;
        }
        playPauseBtn.textContent = "Play";
    }

    function scheduleLoop() {
        if (!isPlaying) return;
        advance();
        const fps = Math.max(1, Number(speedRange?.value) || 12);
        timerId = setTimeout(scheduleLoop, Math.round(1000 / fps));
    }

    function pointerToCell(e) {
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
        const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
        return {
            r: Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL_PX))),
            c: Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL_PX))),
        };
    }

    canvas.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        const { r, c } = pointerToCell(e);
        isDrawing = true;
        drawValue = getCell(grid, r, c) === 1 ? 0 : 1;
        grid = setCell(grid, r, c, drawValue);
        draw();
    });

    canvas.addEventListener("pointermove", (e) => {
        if (!isDrawing) return;
        const { r, c } = pointerToCell(e);
        if (getCell(grid, r, c) !== drawValue) {
            grid = setCell(grid, r, c, drawValue);
            draw();
        }
    });

    window.addEventListener("pointerup", () => {
        isDrawing = false;
    });

    playPauseBtn.addEventListener("click", () => {
        if (isPlaying) {
            stopLoop();
        } else {
            isPlaying = true;
            playPauseBtn.textContent = "Pause";
            scheduleLoop();
        }
    });

    stepBtn?.addEventListener("click", () => {
        stopLoop();
        advance();
    });

    randomBtn?.addEventListener("click", () => {
        stopLoop();
        seed = (seed + 7919) >>> 0;
        grid = randomizeGrid(ROWS, COLS, 0.24, seed);
        generation = 0;
        lastBirths = 0;
        lastDeaths = 0;
        draw();
    });

    clearBtn?.addEventListener("click", () => {
        stopLoop();
        grid = createGrid(ROWS, COLS);
        generation = 0;
        lastBirths = 0;
        lastDeaths = 0;
        draw();
    });

    speedRange?.addEventListener("input", () => {
        if (speedVal) speedVal.textContent = String(speedRange.value);
    });

    patternBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            stopLoop();
            const id = btn.dataset.pattern;
            const base = createGrid(ROWS, COLS);
            const offR = id === "gliderGun" ? 6 : Math.floor(ROWS / 2) - 4;
            const offC = id === "gliderGun" ? 8 : Math.floor(COLS / 2) - 6;
            grid = stampPattern(base, id, offR, offC);
            generation = 0;
            lastBirths = 0;
            lastDeaths = 0;
            draw();
        });
    });

    draw();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
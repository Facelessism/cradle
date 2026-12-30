import {
    DEFAULT_ROWS,
    DEFAULT_COLS,
    CELL_TYPES,
    cellKey,
    createEmptyGrid,
    buildPresetGrid,
    runPathfinder,
} from "./pathfinderEngine.js";

function init() {
    const algoSelect = document.getElementById("algo-select");
    const heuristicSelect = document.getElementById("heuristic-select");
    const diagToggle = document.getElementById("diag-toggle");
    const runBtn = document.getElementById("run-btn");
    const clearPathBtn = document.getElementById("clear-path-btn");
    const clearBoardBtn = document.getElementById("clear-board-btn");
    const brushBtns = document.querySelectorAll(".chip[data-brush]");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const statusBanner = document.getElementById("status-banner");
    const statVisited = document.getElementById("stat-visited");
    const statLength = document.getElementById("stat-length");
    const statCost = document.getElementById("stat-cost");
    const gridEl = document.getElementById("pf-grid");

    if (!gridEl || !algoSelect || !runBtn || !statusBanner) return;

    let grid = buildPresetGrid("barrier", DEFAULT_ROWS, DEFAULT_COLS);
    let start = { r: 7, c: 3 };
    let goal = { r: 7, c: 20 };
    let activeBrush = "wall";
    let isDrawing = false;
    let animTimer = null;

    const cellElements = new Map();

    function cancelAnimation() {
        if (animTimer !== null) {
            clearTimeout(animTimer);
            animTimer = null;
        }
    }

    function renderGridBase() {
        gridEl.replaceChildren();
        cellElements.clear();

        for (let r = 0; r < DEFAULT_ROWS; r += 1) {
            for (let c = 0; c < DEFAULT_COLS; c += 1) {
                const el = document.createElement("div");
                el.className = "pf-cell";
                el.setAttribute("role", "gridcell");
                el.dataset.r = String(r);
                el.dataset.c = String(c);

                el.addEventListener("pointerdown", (e) => {
                    e.preventDefault();
                    isDrawing = true;
                    applyBrush(r, c);
                });
                el.addEventListener("pointerenter", () => {
                    if (isDrawing) applyBrush(r, c);
                });

                cellElements.set(cellKey(r, c), el);
                gridEl.appendChild(el);
            }
        }
        syncCellClasses();
    }

    function syncCellClasses(visitedSet = new Set(), pathSet = new Set()) {
        for (let r = 0; r < DEFAULT_ROWS; r += 1) {
            for (let c = 0; c < DEFAULT_COLS; c += 1) {
                const key = cellKey(r, c);
                const el = cellElements.get(key);
                if (!el) continue;

                el.className = "pf-cell";
                if (r === start.r && c === start.c) {
                    el.classList.add("is-start");
                } else if (r === goal.r && c === goal.c) {
                    el.classList.add("is-goal");
                } else if (grid[r][c] === CELL_TYPES.WALL) {
                    el.classList.add("is-wall");
                } else if (pathSet.has(key)) {
                    el.classList.add("is-path");
                } else if (visitedSet.has(key)) {
                    el.classList.add("is-visited");
                } else if (grid[r][c] === CELL_TYPES.WEIGHTED) {
                    el.classList.add("is-weight");
                }
            }
        }
    }

    function applyBrush(r, c) {
        cancelAnimation();
        if (activeBrush === "start") {
            if (r === goal.r && c === goal.c) return;
            start = { r, c };
            grid[r][c] = CELL_TYPES.EMPTY;
        } else if (activeBrush === "goal") {
            if (r === start.r && c === start.c) return;
            goal = { r, c };
            grid[r][c] = CELL_TYPES.EMPTY;
        } else if (r === start.r && c === start.c) {
            return;
        } else if (r === goal.r && c === goal.c) {
            return;
        } else if (activeBrush === "wall") {
            grid[r][c] = CELL_TYPES.WALL;
        } else if (activeBrush === "weight") {
            grid[r][c] = CELL_TYPES.WEIGHTED;
        } else {
            grid[r][c] = CELL_TYPES.EMPTY;
        }
        syncCellClasses();
    }

    function runVisualization() {
        cancelAnimation();
        const result = runPathfinder(grid, start, goal, {
            algorithm: algoSelect.value,
            heuristic: heuristicSelect?.value || "manhattan",
            allowDiagonal: Boolean(diagToggle?.checked),
            weightCost: 4,
        });

        if (statVisited) statVisited.textContent = String(result.visitedCount);
        if (statLength) statLength.textContent = result.found ? String(result.path.length) : "—";
        if (statCost) {
            statCost.textContent = result.found ? result.totalCost.toFixed(1) : "∞";
        }

        const visitedSet = new Set();
        const pathSet = new Set();
        let vIdx = 0;

        function animateStep() {
            const batch = 6;
            for (let i = 0; i < batch && vIdx < result.visitedOrder.length; i += 1) {
                const node = result.visitedOrder[vIdx++];
                visitedSet.add(cellKey(node.r, node.c));
            }
            syncCellClasses(visitedSet, pathSet);

            if (vIdx < result.visitedOrder.length) {
                animTimer = setTimeout(animateStep, 16);
            } else {
                for (const p of result.path) {
                    pathSet.add(cellKey(p.r, p.c));
                }
                syncCellClasses(visitedSet, pathSet);
                statusBanner.textContent = result.found
                    ? `${result.algorithm.toUpperCase()} found path of length ${result.path.length
                    } (cost ${result.totalCost.toFixed(1)}) after visiting ${result.visitedCount
                    } nodes.`
                    : `${result.algorithm.toUpperCase()} found no reachable path after visiting ${result.visitedCount
                    } nodes.`;
                animTimer = null;
            }
        }

        animateStep();
    }

    window.addEventListener("pointerup", () => {
        isDrawing = false;
    });

    brushBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            activeBrush = btn.dataset.brush || "wall";
            brushBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        });
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            cancelAnimation();
            grid = buildPresetGrid(btn.dataset.preset, DEFAULT_ROWS, DEFAULT_COLS);
            start = { r: 7, c: 3 };
            goal = { r: 7, c: 20 };
            syncCellClasses();
            statusBanner.textContent = `Loaded "${btn.dataset.preset}" preset.`;
        });
    });

    runBtn.addEventListener("click", runVisualization);
    clearPathBtn?.addEventListener("click", () => {
        cancelAnimation();
        syncCellClasses();
        if (statVisited) statVisited.textContent = "0";
        if (statLength) statLength.textContent = "0";
        if (statCost) statCost.textContent = "0";
    });
    clearBoardBtn?.addEventListener("click", () => {
        cancelAnimation();
        grid = createEmptyGrid(DEFAULT_ROWS, DEFAULT_COLS);
        syncCellClasses();
        if (statVisited) statVisited.textContent = "0";
        if (statLength) statLength.textContent = "0";
        if (statCost) statCost.textContent = "0";
    });

    renderGridBase();
    runVisualization();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
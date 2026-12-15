import {
    PRESET_PUZZLES,
    CELL_EMPTY,
    CELL_FILLED,
    CELL_CROSSED,
    createEmptyPlayerGrid,
    evaluateBoardState,
    generateRandomPuzzle,
    createNonogramStore,
} from "./nonogramEngine.js";

function init() {
    const store = createNonogramStore();
    const puzzleSelect = document.getElementById("puzzle-select");
    const gen5Btn = document.getElementById("gen-5-btn");
    const gen10Btn = document.getElementById("gen-10-btn");
    const gen15Btn = document.getElementById("gen-15-btn");
    const toolModeBtn = document.getElementById("tool-mode-btn");
    const checkBtn = document.getElementById("check-btn");
    const clearGridBtn = document.getElementById("clear-grid-btn");
    const statusBanner = document.getElementById("puzzle-status");
    const boardEl = document.getElementById("nonogram-board");

    if (!boardEl || !statusBanner) return;

    let currentPuzzle = null;
    let playerGrid = null;
    let toolMode = CELL_FILLED;
    let showMistakes = false;
    let isDragging = false;
    let dragPaintValue = CELL_FILLED;

    function persist() {
        if (!currentPuzzle || !playerGrid) return;
        store.saveState({
            id: currentPuzzle.id,
            title: currentPuzzle.title,
            size: currentPuzzle.size,
            solution: currentPuzzle.solution,
            playerGrid,
        });
    }

    function loadPuzzle(puzzle, savedGrid = null) {
        currentPuzzle = puzzle;
        const size = puzzle.solution.length;
        playerGrid = savedGrid || createEmptyPlayerGrid(size, size);
        showMistakes = false;
        persist();
        renderBoard();
    }

    function setCellValue(r, c, nextVal) {
        if (!playerGrid || !currentPuzzle) return;
        if (playerGrid[r][c] === nextVal) return;
        playerGrid[r][c] = nextVal;
        showMistakes = false;
        persist();
        renderBoard();
    }

    function renderBoard() {
        if (!currentPuzzle || !playerGrid) return;
        const size = currentPuzzle.solution.length;
        const evalState = evaluateBoardState(currentPuzzle.solution, playerGrid);

        const cellPx = size <= 5 ? 44 : size <= 10 ? 32 : 24;
        boardEl.style.setProperty("--cell-size", `${cellPx}px`);
        boardEl.style.gridTemplateColumns = `auto repeat(${size}, ${cellPx}px)`;
        boardEl.replaceChildren();

        const corner = document.createElement("div");
        corner.className = "clue-corner";
        boardEl.appendChild(corner);

        for (let c = 0; c < size; c += 1) {
            const colHeader = document.createElement("div");
            colHeader.className = "col-clue";
            if (evalState.colSatisfied[c]) {
                colHeader.classList.add("is-satisfied");
            }
            for (const num of evalState.colClues[c]) {
                const span = document.createElement("span");
                span.textContent = String(num);
                colHeader.appendChild(span);
            }
            boardEl.appendChild(colHeader);
        }

        for (let r = 0; r < size; r += 1) {
            const rowHeader = document.createElement("div");
            rowHeader.className = "row-clue";
            if (evalState.rowSatisfied[r]) {
                rowHeader.classList.add("is-satisfied");
            }
            for (const num of evalState.rowClues[r]) {
                const span = document.createElement("span");
                span.textContent = String(num);
                rowHeader.appendChild(span);
            }
            boardEl.appendChild(rowHeader);

            for (let c = 0; c < size; c += 1) {
                const val = playerGrid[r][c];
                const cellBtn = document.createElement("button");
                cellBtn.type = "button";
                cellBtn.className = "nono-cell";
                cellBtn.setAttribute(
                    "aria-label",
                    `Row ${r + 1} Column ${c + 1}: ${val === CELL_FILLED ? "filled" : val === CELL_CROSSED ? "crossed out" : "empty"
                    }`
                );

                if ((c + 1) % 5 === 0 && c < size - 1) {
                    cellBtn.classList.add("is-thick-right");
                }
                if ((r + 1) % 5 === 0 && r < size - 1) {
                    cellBtn.classList.add("is-thick-bottom");
                }
                if (val === CELL_FILLED) {
                    cellBtn.classList.add("is-filled");
                } else if (val === CELL_CROSSED) {
                    cellBtn.classList.add("is-crossed");
                }

                if (showMistakes && val === CELL_FILLED && currentPuzzle.solution[r][c] !== 1) {
                    cellBtn.classList.add("is-mistake");
                }

                cellBtn.addEventListener("contextmenu", (e) => e.preventDefault());

                cellBtn.addEventListener("pointerdown", (e) => {
                    e.preventDefault();
                    isDragging = true;
                    const activeTool = e.button === 2 ? CELL_CROSSED : toolMode;
                    dragPaintValue = val === activeTool ? CELL_EMPTY : activeTool;
                    setCellValue(r, c, dragPaintValue);
                });

                cellBtn.addEventListener("pointerenter", () => {
                    if (!isDragging) return;
                    setCellValue(r, c, dragPaintValue);
                });

                boardEl.appendChild(cellBtn);
            }
        }

        statusBanner.classList.remove("is-solved", "is-warn");
        if (evalState.solved) {
            statusBanner.classList.add("is-solved");
            statusBanner.textContent = `SOLVED — "${currentPuzzle.title}" completed! All row and column clues satisfied.`;
        } else if (showMistakes && evalState.incorrectFilled > 0) {
            statusBanner.classList.add("is-warn");
            statusBanner.textContent = `${currentPuzzle.title}: ${evalState.incorrectFilled} filled cell(s) conflict with the solution.`;
        } else {
            const pct = Math.round(evalState.completionRatio * 100);
            statusBanner.textContent = `${currentPuzzle.title} — ${pct}% target cells filled (${evalState.correctlyFilled}/${evalState.totalTargetFilled}).`;
        }
    }

    window.addEventListener("pointerup", () => {
        isDragging = false;
    });

    puzzleSelect?.addEventListener("change", () => {
        const chosen = PRESET_PUZZLES[puzzleSelect.value];
        if (chosen) {
            loadPuzzle(chosen);
        }
    });

    [
        [gen5Btn, 5],
        [gen10Btn, 10],
        [gen15Btn, 15],
    ].forEach(([btn, size]) => {
        btn?.addEventListener("click", () => {
            const seed = Math.floor(Math.random() * 90000) + 1000;
            const randomPuzzle = generateRandomPuzzle(size, seed);
            loadPuzzle(randomPuzzle);
        });
    });

    toolModeBtn?.addEventListener("click", () => {
        toolMode = toolMode === CELL_FILLED ? CELL_CROSSED : CELL_FILLED;
        toolModeBtn.textContent =
            toolMode === CELL_FILLED ? "Tool: Fill (■)" : "Tool: Mark-X (×)";
    });

    checkBtn?.addEventListener("click", () => {
        showMistakes = true;
        renderBoard();
    });

    clearGridBtn?.addEventListener("click", () => {
        if (!currentPuzzle) return;
        const size = currentPuzzle.solution.length;
        playerGrid = createEmptyPlayerGrid(size, size);
        showMistakes = false;
        persist();
        renderBoard();
    });

    const saved = store.loadState();
    if (saved) {
        if (puzzleSelect && PRESET_PUZZLES[saved.id]) {
            puzzleSelect.value = saved.id;
        }
        loadPuzzle(
            {
                id: saved.id,
                title: saved.title,
                size: saved.size,
                solution: saved.solution,
            },
            saved.playerGrid
        );
    } else {
        loadPuzzle(PRESET_PUZZLES.heart5);
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
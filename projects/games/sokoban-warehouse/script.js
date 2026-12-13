import {
    PRESET_LEVELS,
    parseAsciiLevel,
    cloneGameState,
    createInitialGameState,
    applyMove,
    isLevelSolved,
    detectCornerDeadlocks,
    createScopedSokobanStore,
} from "./sokobanEngine.js";

function init() {
    const store = createScopedSokobanStore();
    let persisted = store.load();

    const levelSelect = document.getElementById("level-select");
    const solvedBadge = document.getElementById("solved-badge");
    const movesCountEl = document.getElementById("moves-count");
    const pushesCountEl = document.getElementById("pushes-count");
    const parCountEl = document.getElementById("par-count");
    const statusBanner = document.getElementById("status-banner");
    const gridEl = document.getElementById("warehouse-grid");
    const undoBtn = document.getElementById("undo-btn");
    const redoBtn = document.getElementById("redo-btn");
    const restartBtn = document.getElementById("restart-btn");
    const dpadBtns = document.querySelectorAll(".dpad-btn[data-dir]");
    const asciiInput = document.getElementById("ascii-input");
    const loadAsciiBtn = document.getElementById("load-ascii-btn");

    if (!gridEl || !levelSelect || !statusBanner) return;

    let currentGame = persisted.currentGame;
    let activeLevelMeta =
        PRESET_LEVELS.find((l) => l.id === persisted.activeLevelId) || PRESET_LEVELS[0];
    let undoStack = [];
    let redoStack = [];

    for (const lvl of PRESET_LEVELS) {
        const opt = document.createElement("option");
        opt.value = lvl.id;
        opt.textContent = lvl.title;
        levelSelect.appendChild(opt);
    }
    levelSelect.value = activeLevelMeta.id;
    if (asciiInput) asciiInput.value = activeLevelMeta.map;

    function persistState() {
        persisted.activeLevelId = activeLevelMeta.id;
        persisted.currentGame = currentGame;
        store.save(persisted);
    }

    function loadLevelFromMap(levelMeta) {
        const parsed = parseAsciiLevel(levelMeta.map);
        activeLevelMeta = levelMeta;
        currentGame = createInitialGameState(parsed);
        undoStack = [];
        redoStack = [];
        if (asciiInput) asciiInput.value = levelMeta.map;
        persistState();
        render();
    }

    function stepDirection(dirKey) {
        const outcome = applyMove(currentGame, dirKey);
        if (!outcome.moved) return;

        undoStack.push(cloneGameState(currentGame));
        if (undoStack.length > 250) undoStack.shift();
        redoStack = [];
        currentGame = outcome.state;

        if (isLevelSolved(currentGame)) {
            persisted.completedLevels[activeLevelMeta.id] = true;
        }

        persistState();
        render();
    }

    function render() {
        const wallSet = new Set(currentGame.walls);
        const goalSet = new Set(currentGame.goals);
        const boxMap = new Map(currentGame.boxes.map((b) => [`${b.x},${b.y}`, b]));
        const deadlockInfo = detectCornerDeadlocks(currentGame);
        const solved = isLevelSolved(currentGame);

        if (movesCountEl) movesCountEl.textContent = String(currentGame.moves);
        if (pushesCountEl) pushesCountEl.textContent = String(currentGame.pushes);
        if (parCountEl) parCountEl.textContent = String(activeLevelMeta.parMoves || "—");

        if (undoBtn) undoBtn.disabled = undoStack.length === 0;
        if (redoBtn) redoBtn.disabled = redoStack.length === 0;

        if (solvedBadge) {
            solvedBadge.textContent = solved
                ? "Completed"
                : persisted.completedLevels[activeLevelMeta.id]
                    ? "Cleared Before"
                    : "In Progress";
        }

        statusBanner.classList.remove("is-solved", "is-deadlock");
        if (solved) {
            statusBanner.classList.add("is-solved");
            statusBanner.textContent = `WAREHOUSE CLEARED — Solved "${activeLevelMeta.title}" in ${currentGame.moves} moves and ${currentGame.pushes} pushes!`;
        } else if (deadlockInfo.hasDeadlock) {
            statusBanner.classList.add("is-deadlock");
            statusBanner.textContent = `CORNER DEADLOCK DETECTED — ${deadlockInfo.deadlockedBoxes.length} crate(s) wedged in an unrecoverable corner. Press Undo (Z).`;
        } else {
            statusBanner.textContent = `Push all ${currentGame.goals.length} crate(s) onto green target docks.`;
        }

        gridEl.style.gridTemplateColumns = `repeat(${currentGame.width}, 42px)`;
        gridEl.replaceChildren();

        for (let y = 0; y < currentGame.height; y += 1) {
            for (let x = 0; x < currentGame.width; x += 1) {
                const key = `${x},${y}`;
                const cell = document.createElement("div");
                cell.className = "soko-cell";

                const isWall = wallSet.has(key);
                const isGoal = goalSet.has(key);
                const hasBox = boxMap.has(key);
                const isPlayer = currentGame.player.x === x && currentGame.player.y === y;

                if (isWall) {
                    cell.classList.add("is-wall");
                } else {
                    if (isGoal) cell.classList.add("is-goal");
                    if (hasBox) {
                        cell.classList.add("is-box");
                        if (isGoal) cell.classList.add("is-on-goal");
                        if (deadlockInfo.deadlockedKeys.has(key)) {
                            cell.classList.add("is-deadlock");
                        }
                        cell.textContent = "■";
                    } else if (isPlayer) {
                        cell.classList.add("is-player");
                        cell.textContent = "@";
                    } else if (isGoal) {
                        cell.textContent = "·";
                    }
                }

                gridEl.appendChild(cell);
            }
        }
    }

    levelSelect.addEventListener("change", () => {
        const found = PRESET_LEVELS.find((l) => l.id === levelSelect.value);
        if (found) {
            loadLevelFromMap(found);
        }
    });

    undoBtn?.addEventListener("click", () => {
        if (undoStack.length === 0) return;
        redoStack.push(cloneGameState(currentGame));
        currentGame = undoStack.pop();
        persistState();
        render();
    });

    redoBtn?.addEventListener("click", () => {
        if (redoStack.length === 0) return;
        undoStack.push(cloneGameState(currentGame));
        currentGame = redoStack.pop();
        persistState();
        render();
    });

    restartBtn?.addEventListener("click", () => {
        loadLevelFromMap(activeLevelMeta);
    });

    dpadBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            stepDirection(btn.dataset.dir);
        });
    });

    loadAsciiBtn?.addEventListener("click", () => {
        if (!asciiInput) return;
        try {
            const customMeta = {
                id: "custom-ascii",
                title: "Custom ASCII Warehouse",
                parMoves: "—",
                map: asciiInput.value,
            };
            loadLevelFromMap(customMeta);
        } catch (err) {
            statusBanner.classList.remove("is-solved");
            statusBanner.classList.add("is-deadlock");
            statusBanner.textContent = err.message;
        }
    });

    window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) {
            return;
        }
        const key = e.key.toUpperCase();
        if (key === "ARROWUP" || key === "W") {
            e.preventDefault();
            stepDirection("UP");
        } else if (key === "ARROWDOWN" || key === "S") {
            e.preventDefault();
            stepDirection("DOWN");
        } else if (key === "ARROWLEFT" || key === "A") {
            e.preventDefault();
            stepDirection("LEFT");
        } else if (key === "ARROWRIGHT" || key === "D") {
            e.preventDefault();
            stepDirection("RIGHT");
        } else if (key === "Z") {
            e.preventDefault();
            undoBtn?.click();
        } else if (key === "Y") {
            e.preventDefault();
            redoBtn?.click();
        } else if (key === "R") {
            e.preventDefault();
            restartBtn?.click();
        }
    });

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
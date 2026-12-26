import {
    createNewGameState,
    stepGameState,
    undoLastMove,
    createScopedGameStore,
} from "./boardEngine.js";

function getTileClass(value) {
    if (value === 0) return "tile-cell";
    if (value <= 2048) return `tile-cell tile-${value}`;
    return "tile-cell tile-high";
}

function init() {
    const store = createScopedGameStore();
    let state = store.load();

    const scoreVal = document.getElementById("score-val");
    const bestVal = document.getElementById("best-val");
    const movesVal = document.getElementById("moves-val");
    const undoBtn = document.getElementById("undo-btn");
    const newGameBtn = document.getElementById("new-game-btn");
    const statusBanner = document.getElementById("status-banner");
    const boardGrid = document.getElementById("board-grid");
    const dpadBtns = document.querySelectorAll(".dpad-btn[data-dir]");

    if (!boardGrid || !statusBanner) return;

    function render() {
        if (scoreVal) scoreVal.textContent = String(state.score);
        if (bestVal) bestVal.textContent = String(state.bestScore);
        if (movesVal) movesVal.textContent = String(state.moves);
        if (undoBtn) undoBtn.disabled = !state.previousSnapshot;

        statusBanner.classList.remove("is-won", "is-gameover");
        if (state.gameOver) {
            statusBanner.classList.add("is-gameover");
            statusBanner.textContent = `No valid moves remaining — Game Over! Final score: ${state.score}.`;
        } else if (state.won) {
            statusBanner.classList.add("is-won");
            statusBanner.textContent = `You reached 2048 in ${state.moves} moves! Keep sliding for a higher score.`;
        } else {
            statusBanner.textContent = "Slide tiles with Arrow Keys, WASD, or swipe gestures.";
        }

        boardGrid.replaceChildren();
        for (let r = 0; r < state.board.length; r += 1) {
            for (let c = 0; c < state.board[r].length; c += 1) {
                const val = state.board[r][c];
                const cell = document.createElement("div");
                cell.className = getTileClass(val);
                cell.setAttribute("role", "gridcell");
                cell.setAttribute("aria-label", val === 0 ? "Empty tile" : `Tile ${val}`);
                cell.textContent = val === 0 ? "" : String(val);
                boardGrid.appendChild(cell);
            }
        }
    }

    function handleMove(direction) {
        const result = stepGameState(state, direction);
        if (!result.moved) return;
        state = result.state;
        store.save(state);
        render();
    }

    newGameBtn?.addEventListener("click", () => {
        state = createNewGameState(Date.now(), state.bestScore);
        store.save(state);
        render();
    });

    undoBtn?.addEventListener("click", () => {
        if (!state.previousSnapshot) return;
        state = undoLastMove(state);
        store.save(state);
        render();
    });

    dpadBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            handleMove(btn.dataset.dir);
        });
    });

    window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
            return;
        }
        const key = e.key.toLowerCase();
        if (key === "arrowleft" || key === "a") {
            e.preventDefault();
            handleMove("left");
        } else if (key === "arrowright" || key === "d") {
            e.preventDefault();
            handleMove("right");
        } else if (key === "arrowup" || key === "w") {
            e.preventDefault();
            handleMove("up");
        } else if (key === "arrowdown" || key === "s") {
            e.preventDefault();
            handleMove("down");
        } else if (key === "z" && state.previousSnapshot) {
            e.preventDefault();
            undoBtn?.click();
        }
    });

    let touchStartX = 0;
    let touchStartY = 0;
    boardGrid.addEventListener(
        "pointerdown",
        (e) => {
            touchStartX = e.clientX;
            touchStartY = e.clientY;
        },
        { passive: true }
    );

    boardGrid.addEventListener(
        "pointerup",
        (e) => {
            const dx = e.clientX - touchStartX;
            const dy = e.clientY - touchStartY;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
            if (Math.abs(dx) > Math.abs(dy)) {
                handleMove(dx > 0 ? "right" : "left");
            } else {
                handleMove(dy > 0 ? "down" : "up");
            }
        },
        { passive: true }
    );

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
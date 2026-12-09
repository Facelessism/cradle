const logic = window.__2048Logic;
const { createInitialState, moveGameState } = logic || {};

const boardElement = document.getElementById("board");
const scoreElement = document.getElementById("scoreValue");
const bestScoreElement = document.getElementById("bestScoreValue");
const statusElement = document.getElementById("status");
const restartButton = document.getElementById("restartBtn");
const gridSizeSelect = document.getElementById("gridSize");

const undoButton = document.getElementById("undoBtn");
const themeSelect = document.getElementById("themeSelect");

let currentSize = 4;
let state = null;
let undoManager = window.GameUndoManager
  ? window.GameUndoManager.createUndoManager(10)
  : null;

function initGame() {
  if (gridSizeSelect) {
    currentSize = parseInt(gridSizeSelect.value, 10);
  }

  if (undoManager) {
    undoManager.clear();
  }

  // Try loading saved state
  const saved = loadGameState(currentSize);
  if (saved && !saved.over) {
    state = saved;
  } else {
    state = createInitialState(currentSize);
  }

  // Load best score for the active grid size
  state.bestScore = getBestScore(currentSize);

  // Update board grid layout
  boardElement.style.gridTemplateColumns = `repeat(${currentSize}, 1fr)`;

  renderBoard();
}

function renderBoard() {
  boardElement.innerHTML = "";

  const theme = themeSelect ? themeSelect.value : "classic";
  state.board.forEach(row => {
    row.forEach(value => {
      const tile = document.createElement("div");
      tile.className = `tile ${value ? `tile--${value}` : "tile--empty"}`;
      if (window.GameThemeEngine && value) {
        tile.style.backgroundColor = window.GameThemeEngine.getTileColor(
          value,
          theme
        );
      }
      tile.textContent = value || "";
      boardElement.appendChild(tile);
    });
  });

  scoreElement.textContent = state.score;
  saveBestScore(state.size, state.score);
  state.bestScore = getBestScore(state.size);
  bestScoreElement.textContent = state.bestScore;

  if (undoButton && undoManager) {
    undoButton.disabled = !undoManager.getCanUndo();
  }

  if (state.won) {
    statusElement.textContent =
      "You reached 2048. Keep going or restart for a fresh run.";
  } else if (state.over) {
    statusElement.textContent = "No moves left. Press restart to play again.";
  } else {
    statusElement.textContent = "Use the arrow keys to move the tiles.";
  }
}

function handleMove(direction) {
  if (undoManager) {
    undoManager.pushState(state);
  }

  const nextState = moveGameState(state, direction);

  if (!nextState.moved) {
    if (undoManager) undoManager.undo(); // Pop if no move occurred
    return;
  }

  state = nextState;
  saveGameState(state.size, state);
  saveBestScore(state.size, state.score);
  renderBoard();
}

function handleUndo() {
  if (!undoManager || !undoManager.getCanUndo()) return;
  state = undoManager.undo(state);
  saveGameState(state.size, state);
  renderBoard();
}

function restartGame() {
  if (undoManager) undoManager.clear();
  clearGameState(currentSize);
  state = createInitialState(currentSize);
  state.bestScore = getBestScore(currentSize);
  renderBoard();
}

const keybindsController =
  typeof CradleKeybinds !== "undefined"
    ? CradleKeybinds.create({
        gameId: "2048-game",
        title: "2048 Game",
        mountButton: ".controls",
        buttonTitles: {
          undo: { element: undoButton, label: "Undo Move" },
          restart: { element: restartButton, label: "Restart Game" },
        },
        presets: [
          {
            label: "Arrow Keys",
            bindings: {
              up: "ArrowUp",
              down: "ArrowDown",
              left: "ArrowLeft",
              right: "ArrowRight",
            },
          },
          {
            label: "WASD",
            bindings: { up: "w", down: "s", left: "a", right: "d" },
          },
          {
            label: "IJKL",
            bindings: { up: "i", down: "k", left: "j", right: "l" },
          },
        ],
        actions: [
          {
            id: "up",
            label: "Move Up",
            group: "Board Moves",
            defaultKey: "ArrowUp",
            defaultAliases: ["w"],
          },
          {
            id: "down",
            label: "Move Down",
            group: "Board Moves",
            defaultKey: "ArrowDown",
            defaultAliases: ["s"],
          },
          {
            id: "left",
            label: "Move Left",
            group: "Board Moves",
            defaultKey: "ArrowLeft",
            defaultAliases: ["a"],
          },
          {
            id: "right",
            label: "Move Right",
            group: "Board Moves",
            defaultKey: "ArrowRight",
            defaultAliases: ["d"],
          },
          {
            id: "undo",
            label: "Undo Move",
            group: "Game Actions",
            defaultKey: "z",
          },
          {
            id: "restart",
            label: "Restart Game",
            group: "Game Actions",
            defaultKey: "r",
          },
        ],
        onAction: (actionId, event) => {
          event.preventDefault();
          if (
            actionId === "up" ||
            actionId === "down" ||
            actionId === "left" ||
            actionId === "right"
          ) {
            handleMove(actionId);
          } else if (actionId === "undo") {
            handleUndo();
          } else if (actionId === "restart") {
            restartGame();
          }
        },
      })
    : null;

if (!keybindsController) {
  document.addEventListener("keydown", event => {
    const map = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      w: "up",
      s: "down",
      a: "left",
      d: "right",
    };

    const direction = map[event.key];
    if (!direction) {
      return;
    }

    event.preventDefault();
    handleMove(direction);
  });
}

restartButton.addEventListener("click", restartGame);

if (undoButton) {
  undoButton.addEventListener("click", handleUndo);
}

if (gridSizeSelect) {
  gridSizeSelect.addEventListener("change", () => {
    if (state && !state.over) {
      saveGameState(currentSize, state);
    }
    initGame();
  });
}

if (themeSelect) {
  themeSelect.addEventListener("change", () => {
    renderBoard();
  });
}

// Synchronize state across tabs if score changes elsewhere
window.addEventListener("storage", event => {
  if (!event.key || !event.key.startsWith("cradle_2048_")) return;
  const updatedBest = getBestScore(currentSize);
  if (state && updatedBest > state.bestScore) {
    state.bestScore = updatedBest;
    bestScoreElement.textContent = state.bestScore;
  }
});

initGame();

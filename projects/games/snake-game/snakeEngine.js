export const MIN_GRID_SIZE = 5;
export const DEFAULT_GRID_SIZE = 20;

export const DIRECTIONS = Object.freeze({
  UP: { x: 0, y: -1 },
  DOWN: { x: 0, y: 1 },
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
});

/**
 * Validates that gridSize is a safe integer meeting the minimum board dimensions
 * required to fit the 3-segment initial snake and at least one food cell.
 * @param {number} gridSize
 * @returns {number}
 */
export function validateGridSize(gridSize) {
  if (
    typeof gridSize !== "number" ||
    !Number.isInteger(gridSize) ||
    gridSize < MIN_GRID_SIZE
  ) {
    throw new RangeError(
      `Invalid gridSize (${String(gridSize)}): expected an integer >= ${MIN_GRID_SIZE}.`
    );
  }
  return gridSize;
}

/**
 * Picks a random unoccupied cell on the grid for food placement.
 * Returns null only if the entire board is filled (win condition).
 * @param {number} gridSize
 * @param {Array<{ x: number, y: number }>} snake
 * @param {() => number} [rng=Math.random]
 * @returns {{ x: number, y: number } | null}
 */
export function spawnFood(gridSize, snake, rng = Math.random) {
  const occupied = new Set(snake.map((segment) => `${segment.x},${segment.y}`));
  const freeCells = [];

  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      if (!occupied.has(`${x},${y}`)) {
        freeCells.push({ x, y });
      }
    }
  }

  if (freeCells.length === 0) {
    return null;
  }

  const index = Math.floor(rng() * freeCells.length);
  return freeCells[index];
}

/**
 * Creates a validated initial game state with a centered 3-segment horizontal snake
 * and a guaranteed valid food position.
 * @param {{ gridSize?: number, rng?: () => number }} [options]
 */
export function createInitialState(options = {}) {
  const { gridSize = DEFAULT_GRID_SIZE, rng = Math.random } = options;
  validateGridSize(gridSize);

  const midX = Math.floor(gridSize / 2);
  const midY = Math.floor(gridSize / 2);

  const snake = [
    { x: midX, y: midY },
    { x: midX - 1, y: midY },
    { x: midX - 2, y: midY },
  ];

  const food = spawnFood(gridSize, snake, rng);
  if (!food) {
    throw new Error(
      `Unable to spawn initial food on a ${gridSize}x${gridSize} board.`
    );
  }

  return {
    gridSize,
    snake,
    direction: DIRECTIONS.RIGHT,
    nextDirection: DIRECTIONS.RIGHT,
    food,
    score: 0,
    status: "idle",
  };
}

/**
 * Advances the snake simulation by one tick.
 * @param {ReturnType<typeof createInitialState>} state
 * @param {() => number} [rng=Math.random]
 */
export function stepGame(state, rng = Math.random) {
  if (state.status === "gameover" || state.status === "won") {
    return state;
  }

  const direction = state.nextDirection;
  const head = state.snake[0];
  const nextHead = {
    x: head.x + direction.x,
    y: head.y + direction.y,
  };

  if (
    nextHead.x < 0 ||
    nextHead.y < 0 ||
    nextHead.x >= state.gridSize ||
    nextHead.y >= state.gridSize
  ) {
    return {
      ...state,
      direction,
      status: "gameover",
    };
  }

  const eatsFood =
    state.food !== null &&
    nextHead.x === state.food.x &&
    nextHead.y === state.food.y;

  const bodyToCheck = eatsFood ? state.snake : state.snake.slice(0, -1);
  const hitsSelf = bodyToCheck.some(
    (segment) => segment.x === nextHead.x && segment.y === nextHead.y
  );

  if (hitsSelf) {
    return {
      ...state,
      direction,
      status: "gameover",
    };
  }

  const nextSnake = eatsFood
    ? [nextHead, ...state.snake]
    : [nextHead, ...state.snake.slice(0, -1)];

  const nextScore = eatsFood ? state.score + 1 : state.score;
  const nextFood = eatsFood
    ? spawnFood(state.gridSize, nextSnake, rng)
    : state.food;

  const won = eatsFood && nextFood === null;

  return {
    ...state,
    snake: nextSnake,
    direction,
    food: nextFood,
    score: nextScore,
    status: won ? "won" : "running",
  };
}
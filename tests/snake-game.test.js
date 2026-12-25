const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SnakeEngine = require("../projects/games/snake-game/snakeEngine.js");

test("Issue #1196 - canvas text resolves CSS colors instead of using var() strings", () => {
  const scriptPath = path.resolve(
    __dirname,
    "../projects/games/snake-game/script.js"
  );
  const source = fs.readFileSync(scriptPath, "utf8");

  assert.match(source, /getComputedStyle\(document\.documentElement\)/);
  assert.match(source, /resolveCSSColor\("--text-muted", "#94a3b8"\)/);
  assert.match(source, /resolveCSSColor\("--text-main", "#f8fafc"\)/);
  assert.doesNotMatch(source, /ctx\.fillStyle\s*=\s*"var\(/);
  assert.match(
    source,
    /document\.documentElement\.addEventListener\("cradle:themechange", render\)/
  );
});
test("Issue #1162 - changing speed releases focus for keyboard controls", () => {
  const scriptPath = path.resolve(
    __dirname,
    "../projects/games/snake-game/script.js"
  );
  const source = fs.readFileSync(scriptPath, "utf8");

  assert.match(
    source,
    /speedSelect\?\.addEventListener\("change",\s*\(\)\s*=>\s*\{\s*speedSelect\.blur\(\);\s*\}\s*\)/
  );
});

test("createInitialState initializes standard snake game state", () => {
  const state = SnakeEngine.createInitialState();

  assert.equal(state.gridSize, 20);
  assert.equal(state.snake.length, 3);
  assert.equal(state.score, 0);
  assert.equal(state.isGameOver, false);
  assert.equal(state.isPaused, false);
  assert.ok(state.food, "Food should be generated");
  assert.equal(state.direction.name, "RIGHT");
});
test("createInitialState respects custom initialLength", () => {
  const state = SnakeEngine.createInitialState({
    initialLength: 5,
  });

  assert.equal(
    state.snake.length,
    5,
    "Snake should use the requested initialLength"
  );
});
test("createInitialState rejects initialLength larger than gridSize", () => {
  assert.throws(
    () =>
      SnakeEngine.createInitialState({
        gridSize: 4,
        initialLength: 5,
      }),
    /initialLength cannot be greater than gridSize/
  );
});
test("createInitialState rejects non-positive initialLength", () => {
  assert.throws(
    () =>
      SnakeEngine.createInitialState({
        initialLength: 0,
      }),
    /initialLength must be a positive integer/
  );
});

test("Issue #1195 - board dimension validation accepts defaults and boundaries", () => {
  assert.deepEqual(SnakeEngine.validateBoardDimensions(), {
    gridSize: 20,
    initialLength: 3,
  });

  assert.deepEqual(SnakeEngine.validateBoardDimensions(3, 3), {
    gridSize: 3,
    initialLength: 3,
  });

  assert.deepEqual(
    SnakeEngine.validateBoardDimensions(
      SnakeEngine.MAX_GRID_SIZE,
      SnakeEngine.MAX_GRID_SIZE
    ),
    {
      gridSize: SnakeEngine.MAX_GRID_SIZE,
      initialLength: SnakeEngine.MAX_GRID_SIZE,
    }
  );
});

test("Issue #1195 - board dimensions reject invalid numbers", () => {
  for (const gridSize of [0, -1, 2, 2.5, 201, NaN, Infinity, -Infinity]) {
    assert.throws(() => SnakeEngine.validateBoardDimensions(gridSize, 1));
  }

  for (const initialLength of [0, -1, 2.5, NaN, Infinity, -Infinity]) {
    assert.throws(() => SnakeEngine.validateBoardDimensions(20, initialLength));
  }
});

test("Issue #1195 - board dimensions reject strings and unsupported types", () => {
  for (const gridSize of ["", " ", "20", "20abc", true, false, null, [], {}]) {
    assert.throws(() => SnakeEngine.validateBoardDimensions(gridSize, 1));
  }

  for (const initialLength of [
    "",
    " ",
    "3",
    "3abc",
    true,
    false,
    null,
    [],
    {},
  ]) {
    assert.throws(() => SnakeEngine.validateBoardDimensions(20, initialLength));
  }
});

test("Issue #1195 - invalid combined dimensions are rejected atomically", () => {
  assert.throws(
    () => SnakeEngine.createInitialState({ gridSize: 20, initialLength: 21 }),
    /initialLength cannot be greater than gridSize/
  );
  assert.throws(
    () => SnakeEngine.createInitialState({ gridSize: "20", initialLength: 3 }),
    TypeError
  );
  assert.throws(
    () => SnakeEngine.createInitialState({ gridSize: 20, initialLength: "3" }),
    TypeError
  );
});

test("Issue #1195 - valid custom boards remain playable and bounded", () => {
  for (const gridSize of [3, 4, 20, 120, SnakeEngine.MAX_GRID_SIZE]) {
    const initialLength = gridSize <= 4 ? 3 : 5;
    const state = SnakeEngine.createInitialState({ gridSize, initialLength });

    assert.equal(state.gridSize, gridSize);
    assert.equal(state.snake.length, initialLength);
    assert.ok(state.food);
    state.snake.forEach(segment => {
      assert.equal(SnakeEngine.checkWallCollision(segment, gridSize), false);
    });
  }

  const fullLength = SnakeEngine.createInitialState({
    gridSize: 200,
    initialLength: 200,
  });
  assert.equal(fullLength.snake.length, 200);
  fullLength.snake.forEach(segment => {
    assert.equal(SnakeEngine.checkWallCollision(segment, 200), false);
  });
});

test("Issue #1195 - maze layout rejects invalid custom dimensions", () => {
  assert.throws(() => SnakeEngine.createMazeObstacles(0), RangeError);
  assert.throws(() => SnakeEngine.createMazeObstacles("20"), TypeError);
});
test("isValidDirectionChange prevents 180-degree suicidal reversal", () => {
  const { UP, DOWN, LEFT, RIGHT } = SnakeEngine.DIRECTIONS;

  // Cannot turn directly opposite
  assert.equal(SnakeEngine.isValidDirectionChange(RIGHT, LEFT), false);
  assert.equal(SnakeEngine.isValidDirectionChange(LEFT, RIGHT), false);
  assert.equal(SnakeEngine.isValidDirectionChange(UP, DOWN), false);
  assert.equal(SnakeEngine.isValidDirectionChange(DOWN, UP), false);

  // Can turn 90 degrees
  assert.equal(SnakeEngine.isValidDirectionChange(RIGHT, UP), true);
  assert.equal(SnakeEngine.isValidDirectionChange(RIGHT, DOWN), true);
  assert.equal(SnakeEngine.isValidDirectionChange(UP, LEFT), true);
  assert.equal(SnakeEngine.isValidDirectionChange(UP, RIGHT), true);
});

test("checkWallCollision detects boundary wall collisions", () => {
  assert.equal(SnakeEngine.checkWallCollision({ x: 0, y: 0 }, 20), false);
  assert.equal(SnakeEngine.checkWallCollision({ x: 19, y: 19 }, 20), false);

  assert.equal(SnakeEngine.checkWallCollision({ x: -1, y: 5 }, 20), true);
  assert.equal(SnakeEngine.checkWallCollision({ x: 20, y: 5 }, 20), true);
  assert.equal(SnakeEngine.checkWallCollision({ x: 5, y: -1 }, 20), true);
  assert.equal(SnakeEngine.checkWallCollision({ x: 5, y: 20 }, 20), true);
});

test("checkSelfCollision returns false for safe movements", () => {
  const snake = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
    { x: 7, y: 10 },
  ];

  // Moving forward into empty space
  assert.equal(SnakeEngine.checkSelfCollision({ x: 11, y: 10 }, snake), false);
  // Moving up into empty space
  assert.equal(SnakeEngine.checkSelfCollision({ x: 10, y: 9 }, snake), false);
});

test("Issue #998 - checkSelfCollision detects head colliding with any body segment", () => {
  // A snake looped in a U-shape:
  // (10,10) Head -> (10,9) -> (9,9) -> (9,10) -> (9,11) -> (10,11)
  const snake = [
    { x: 10, y: 10 },
    { x: 10, y: 9 },
    { x: 9, y: 9 },
    { x: 9, y: 10 },
    { x: 9, y: 11 },
    { x: 10, y: 11 },
  ];

  // If head attempts to move into (9,10) (an existing body segment)
  const collidingHead = { x: 9, y: 10 };
  assert.equal(
    SnakeEngine.checkSelfCollision(collidingHead, snake),
    true,
    "Self-collision must be detected when head matches a body segment"
  );
});

test("Issue #998 - Reproduction: Snake of >= 5 segments steering into its own body triggers Game Over", () => {
  // Set up snake with 6 segments in an almost-closed square:
  // Head at (5, 5), body looping around: (5,4), (4,4), (4,5), (4,6), (5,6)
  const snake = [
    { x: 5, y: 5 }, // head
    { x: 5, y: 4 },
    { x: 4, y: 4 },
    { x: 4, y: 5 },
    { x: 4, y: 6 },
    { x: 5, y: 6 },
  ];

  const state = {
    gridSize: 20,
    snake,
    direction: SnakeEngine.DIRECTIONS.LEFT,
    nextDirection: SnakeEngine.DIRECTIONS.LEFT, // Steers directly into segment (4,5)
    food: { x: 15, y: 15 },
    score: 50,
    highScore: 100,
    isGameOver: false,
    isPaused: false,
    deathReason: null,
  };

  const nextState = SnakeEngine.stepGame(state);

  assert.equal(
    nextState.isGameOver,
    true,
    "Game must immediately transition to game-over when head collides with body"
  );
  assert.equal(
    nextState.deathReason,
    "self",
    "Death reason must identify self-collision"
  );
});

test("stepGame moves snake and handles food consumption accurately", () => {
  const initial = SnakeEngine.createInitialState({ gridSize: 20 });
  const foodPos = { x: initial.snake[0].x + 1, y: initial.snake[0].y };

  const stateWithFoodAhead = {
    ...initial,
    food: foodPos,
  };

  // Step into food
  const afterFoodState = SnakeEngine.stepGame(stateWithFoodAhead, () => 0.5);

  assert.equal(afterFoodState.score, 10, "Score should increment by 10");
  assert.equal(
    afterFoodState.snake.length,
    4,
    "Snake should grow by 1 segment"
  );
  assert.deepEqual(
    afterFoodState.snake[0],
    foodPos,
    "New head should be on the food tile"
  );
  assert.notDeepEqual(
    afterFoodState.food,
    foodPos,
    "New food should be spawned elsewhere"
  );
});

test("generateFood never spawns on top of existing snake segments", () => {
  const gridSize = 5;
  // Fill almost entire 5x5 grid with snake
  const snake = [];
  for (let x = 0; x < gridSize; x++) {
    for (let y = 0; y < gridSize; y++) {
      if (!(x === 4 && y === 4)) {
        snake.push({ x, y });
      }
    }
  }

  // Only (4,4) is free
  const food = SnakeEngine.generateFood(snake, gridSize);
  assert.deepEqual(food, { x: 4, y: 4 });
});

test("Classic mode (default) has no obstacles", () => {
  const state = SnakeEngine.createInitialState();
  assert.equal(state.mode, "classic");
  assert.deepEqual(state.obstacles, []);

  const explicit = SnakeEngine.createInitialState({ mode: "unknown" });
  assert.equal(explicit.mode, "classic");
  assert.deepEqual(explicit.obstacles, []);
});

test("Maze mode creates obstacles that don't overlap the snake or food", () => {
  const state = SnakeEngine.createInitialState({ mode: "maze" });
  assert.equal(state.mode, "maze");
  assert.ok(state.obstacles.length > 0, "Maze mode should have obstacles");

  const blocked = new Set(state.obstacles.map(o => `${o.x},${o.y}`));
  state.snake.forEach(seg =>
    assert.equal(blocked.has(`${seg.x},${seg.y}`), false)
  );
  assert.equal(blocked.has(`${state.food.x},${state.food.y}`), false);

  // All obstacles are inside the board
  state.obstacles.forEach(o => {
    assert.equal(SnakeEngine.checkWallCollision(o, state.gridSize), false);
  });
});

test("Maze mode keeps the snake's opening path clear", () => {
  let state = SnakeEngine.createInitialState({ mode: "maze" });
  state.food = null;
  const head = state.snake[0];
  // Moving RIGHT from the start must reach the outer wall without hitting an obstacle
  for (let x = head.x + 1; x < state.gridSize; x++) {
    state = SnakeEngine.stepGame({ ...state, food: { x: 0, y: 0 } });
    assert.equal(state.isGameOver, false, `crashed early at x=${x}`);
  }
});

test("checkObstacleCollision detects obstacle hits", () => {
  const obstacles = [
    { x: 3, y: 3 },
    { x: 4, y: 3 },
  ];
  assert.equal(
    SnakeEngine.checkObstacleCollision({ x: 3, y: 3 }, obstacles),
    true
  );
  assert.equal(
    SnakeEngine.checkObstacleCollision({ x: 5, y: 3 }, obstacles),
    false
  );
  assert.equal(SnakeEngine.checkObstacleCollision({ x: 3, y: 3 }, []), false);
  assert.equal(SnakeEngine.checkObstacleCollision({ x: 3, y: 3 }), false);
});

test("stepGame ends the game when the snake hits an obstacle", () => {
  const state = {
    ...SnakeEngine.createInitialState({ mode: "maze" }),
    snake: [
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 3, y: 5 },
    ],
    direction: SnakeEngine.DIRECTIONS.RIGHT,
    nextDirection: SnakeEngine.DIRECTIONS.RIGHT,
    obstacles: [{ x: 6, y: 5 }],
    food: { x: 0, y: 0 },
  };

  const next = SnakeEngine.stepGame(state);
  assert.equal(next.isGameOver, true);
  assert.equal(next.deathReason, "obstacle");
  // Snake does not move into the obstacle
  assert.deepEqual(next.snake[0], { x: 5, y: 5 });
});

test("generateFood never spawns inside obstacles", () => {
  const gridSize = 3;
  const snake = [{ x: 0, y: 0 }];
  // Block every cell except (2,2)
  const obstacles = [];
  for (let x = 0; x < gridSize; x++) {
    for (let y = 0; y < gridSize; y++) {
      if (!(x === 0 && y === 0) && !(x === 2 && y === 2)) {
        obstacles.push({ x, y });
      }
    }
  }
  for (let i = 0; i < 20; i++) {
    const food = SnakeEngine.generateFood(
      snake,
      gridSize,
      Math.random,
      obstacles
    );
    assert.deepEqual(food, { x: 2, y: 2 });
  }
});

test("Food eaten in Maze mode respawns outside obstacles", () => {
  const base = SnakeEngine.createInitialState({ mode: "maze" });
  const head = base.snake[0];
  const state = { ...base, food: { x: head.x + 1, y: head.y } };

  for (let i = 0; i < 50; i++) {
    const next = SnakeEngine.stepGame(state);
    assert.equal(next.score, 10);
    assert.equal(
      SnakeEngine.checkObstacleCollision(next.food, next.obstacles),
      false
    );
  }
});

test("Issue #1163 - requestDirection ignores input before Start, while paused, and after game over", () => {
  const scriptPath = path.resolve(
    __dirname,
    "../projects/games/snake-game/script.js"
  );
  const source = fs.readFileSync(scriptPath, "utf8");
  const match = source.match(
    /function requestDirection\(newDir, playerId = "player1"\) \{[\s\S]*?\n  \}/
  );
  assert.ok(match, "Must find requestDirection in snake-game/script.js");

  const sounds = [];
  const context = {
    SnakeEngine,
    isRunning: false,
    gameState: {
      isPaused: false,
      isGameOver: false,
      playerMode: SnakeEngine.PLAYER_MODES.SOLO,
      direction: SnakeEngine.DIRECTIONS.RIGHT,
    },
    inputQueue: [],
    playerInputQueues: { player1: [], player2: [] },
    playSound(name) {
      sounds.push(name);
    },
  };

  vm.createContext(context);
  vm.runInContext(match[0], context);

  // Before Start (!isRunning)
  context.requestDirection(SnakeEngine.DIRECTIONS.UP);
  assert.deepEqual(context.inputQueue, []);
  assert.deepEqual(sounds, []);

  // While paused (gameState.isPaused)
  context.isRunning = true;
  context.gameState.isPaused = true;
  context.requestDirection(SnakeEngine.DIRECTIONS.UP);
  assert.deepEqual(context.inputQueue, []);
  assert.deepEqual(sounds, []);

  // After game over (gameState.isGameOver)
  context.gameState.isPaused = false;
  context.gameState.isGameOver = true;
  context.requestDirection(SnakeEngine.DIRECTIONS.UP);
  assert.deepEqual(context.inputQueue, []);
  assert.deepEqual(sounds, []);

  // Active gameplay accepts valid turn and plays turn sound
  context.gameState.isGameOver = false;
  context.requestDirection(SnakeEngine.DIRECTIONS.UP);
  assert.deepEqual(context.inputQueue, [SnakeEngine.DIRECTIONS.UP]);
  assert.deepEqual(sounds, ["turn"]);
});

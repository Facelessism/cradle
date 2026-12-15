export const STORAGE_NAMESPACE = "cradle:sokoban-warehouse";
export const SOKOBAN_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;

export const DIRECTIONS = Object.freeze({
    UP: { dx: 0, dy: -1, code: "U" },
    DOWN: { dx: 0, dy: 1, code: "D" },
    LEFT: { dx: -1, dy: 0, code: "L" },
    RIGHT: { dx: 1, dy: 0, code: "R" },
});

export const PRESET_LEVELS = Object.freeze([
    {
        id: "dock-01",
        title: "1. Loading Bay Basics",
        parMoves: 12,
        map: [
            "#######",
            "#  .  #",
            "#  $  #",
            "# .@$ #",
            "#  $  #",
            "#  .  #",
            "#######",
        ].join("\n"),
    },
    {
        id: "dock-02",
        title: "2. Cross-Aisle Shift",
        parMoves: 24,
        map: [
            "########",
            "#   .  #",
            "# #$#  #",
            "#  @ $.#",
            "# #$#  #",
            "#   .  #",
            "########",
        ].join("\n"),
    },
    {
        id: "dock-03",
        title: "3. Twin Alcoves",
        parMoves: 33,
        map: [
            "#########",
            "#..   ..#",
            "# $$ $$ #",
            "#   @   #",
            "#  ###  #",
            "#       #",
            "#########",
        ].join("\n"),
    },
    {
        id: "dock-04",
        title: "4. Central Pillar",
        parMoves: 44,
        map: [
            "#########",
            "#   .   #",
            "# $ # $ #",
            "# . @ . #",
            "# $ # $ #",
            "#   .   #",
            "#########",
        ].join("\n"),
    },
    {
        id: "dock-05",
        title: "5. Freight Sorting Yard",
        parMoves: 58,
        map: [
            "##########",
            "#   #  ..#",
            "# $    ..#",
            "#  ##$#  #",
            "#  @  $  #",
            "#  $  #  #",
            "#        #",
            "##########",
        ].join("\n"),
    },
]);

function coordKey(x, y) {
    return `${x},${y}`;
}

export function parseAsciiLevel(asciiMap) {
    if (typeof asciiMap !== "string" || !asciiMap.trim()) {
        throw new TypeError("ASCII level map must be a non-empty string.");
    }

    const rawLines = asciiMap
        .replace(/\r\n/g, "\n")
        .split("\n")
        .filter((line) => line.length > 0);

    if (rawLines.length < 3) {
        throw new RangeError("Sokoban level must have at least 3 rows.");
    }

    const height = rawLines.length;
    const width = Math.max(...rawLines.map((l) => l.length));
    const walls = new Set();
    const goals = new Set();
    const boxes = [];
    let player = null;

    for (let y = 0; y < height; y += 1) {
        const line = rawLines[y].padEnd(width, " ");
        for (let x = 0; x < width; x += 1) {
            const ch = line[x];
            const key = coordKey(x, y);

            if (ch === "#") {
                walls.add(key);
            } else if (ch === ".") {
                goals.add(key);
            } else if (ch === "$") {
                boxes.push({ x, y });
            } else if (ch === "*") {
                goals.add(key);
                boxes.push({ x, y });
            } else if (ch === "@") {
                if (player !== null) {
                    throw new Error("Sokoban level cannot contain multiple player start positions.");
                }
                player = { x, y };
            } else if (ch === "+") {
                if (player !== null) {
                    throw new Error("Sokoban level cannot contain multiple player start positions.");
                }
                goals.add(key);
                player = { x, y };
            } else if (ch !== " " && ch !== "_" && ch !== "-") {
                throw new SyntaxError(`Unsupported Sokoban map character "${ch}" at (${x}, ${y}).`);
            }
        }
    }

    if (!player) {
        throw new Error("Sokoban level is missing a player start marker (@ or +).");
    }
    if (boxes.length === 0) {
        throw new Error("Sokoban level must contain at least one crate ($ or *).");
    }
    if (boxes.length !== goals.size) {
        throw new Error(
            `Crate/goal count mismatch: found ${boxes.length} crate(s) and ${goals.size} goal(s).`
        );
    }

    boxes.sort((a, b) => (a.y === b.y ? a.x - b.x : a.y - b.y));

    return {
        width,
        height,
        walls: [...walls].sort(),
        goals: [...goals].sort(),
        player,
        boxes,
    };
}

export function cloneGameState(state) {
    return {
        width: state.width,
        height: state.height,
        walls: state.walls.slice(),
        goals: state.goals.slice(),
        player: { x: state.player.x, y: state.player.y },
        boxes: state.boxes.map((b) => ({ x: b.x, y: b.y })),
        moves: Number(state.moves) || 0,
        pushes: Number(state.pushes) || 0,
    };
}

export function createInitialGameState(parsedLevel) {
    return {
        width: parsedLevel.width,
        height: parsedLevel.height,
        walls: parsedLevel.walls.slice(),
        goals: parsedLevel.goals.slice(),
        player: { x: parsedLevel.player.x, y: parsedLevel.player.y },
        boxes: parsedLevel.boxes.map((b) => ({ x: b.x, y: b.y })),
        moves: 0,
        pushes: 0,
    };
}

function resolveDirection(dirInput) {
    if (typeof dirInput === "string") {
        const key = dirInput.trim().toUpperCase();
        if (DIRECTIONS[key]) return DIRECTIONS[key];
        if (key === "W" || key === "ARROWUP" || key === "U") return DIRECTIONS.UP;
        if (key === "S" || key === "ARROWDOWN" || key === "D") return DIRECTIONS.DOWN;
        if (key === "A" || key === "ARROWLEFT" || key === "L") return DIRECTIONS.LEFT;
        if (key === "D" || key === "ARROWRIGHT" || key === "R") return DIRECTIONS.RIGHT;
    } else if (
        dirInput &&
        typeof dirInput === "object" &&
        typeof dirInput.dx === "number" &&
        typeof dirInput.dy === "number"
    ) {
        return dirInput;
    }
    throw new Error(`Invalid movement direction "${String(dirInput)}".`);
}

export function applyMove(state, directionInput) {
    const dir = resolveDirection(directionInput);
    const wallSet = new Set(state.walls);
    const nextX = state.player.x + dir.dx;
    const nextY = state.player.y + dir.dy;

    if (
        nextX < 0 ||
        nextY < 0 ||
        nextX >= state.width ||
        nextY >= state.height ||
        wallSet.has(coordKey(nextX, nextY))
    ) {
        return {
            state: cloneGameState(state),
            moved: false,
            pushed: false,
            blockedReason: "wall",
        };
    }

    const boxIndex = state.boxes.findIndex((b) => b.x === nextX && b.y === nextY);

    if (boxIndex === -1) {
        const nextState = cloneGameState(state);
        nextState.player = { x: nextX, y: nextY };
        nextState.moves += 1;
        return {
            state: nextState,
            moved: true,
            pushed: false,
            blockedReason: null,
        };
    }

    const pushTargetX = nextX + dir.dx;
    const pushTargetY = nextY + dir.dy;
    const pushTargetKey = coordKey(pushTargetX, pushTargetY);

    if (
        pushTargetX < 0 ||
        pushTargetY < 0 ||
        pushTargetX >= state.width ||
        pushTargetY >= state.height ||
        wallSet.has(pushTargetKey)
    ) {
        return {
            state: cloneGameState(state),
            moved: false,
            pushed: false,
            blockedReason: "box-wall",
        };
    }

    const anotherBoxBlocking = state.boxes.some(
        (b, idx) => idx !== boxIndex && b.x === pushTargetX && b.y === pushTargetY
    );
    if (anotherBoxBlocking) {
        return {
            state: cloneGameState(state),
            moved: false,
            pushed: false,
            blockedReason: "box-box",
        };
    }

    const nextState = cloneGameState(state);
    nextState.player = { x: nextX, y: nextY };
    nextState.boxes[boxIndex] = { x: pushTargetX, y: pushTargetY };
    nextState.moves += 1;
    nextState.pushes += 1;

    return {
        state: nextState,
        moved: true,
        pushed: true,
        blockedReason: null,
    };
}

export function isLevelSolved(state) {
    const goalSet = new Set(state.goals);
    if (state.boxes.length !== goalSet.size) return false;
    return state.boxes.every((b) => goalSet.has(coordKey(b.x, b.y)));
}

export function detectCornerDeadlocks(state) {
    const wallSet = new Set(state.walls);
    const goalSet = new Set(state.goals);

    const isWallAt = (x, y) =>
        x < 0 || y < 0 || x >= state.width || y >= state.height || wallSet.has(coordKey(x, y));

    const deadlockedBoxes = [];
    const deadlockedKeys = new Set();

    for (let i = 0; i < state.boxes.length; i += 1) {
        const box = state.boxes[i];
        const key = coordKey(box.x, box.y);
        if (goalSet.has(key)) {
            continue;
        }

        const blockedUp = isWallAt(box.x, box.y - 1);
        const blockedDown = isWallAt(box.x, box.y + 1);
        const blockedLeft = isWallAt(box.x - 1, box.y);
        const blockedRight = isWallAt(box.x + 1, box.y);

        const verticalBlocked = blockedUp || blockedDown;
        const horizontalBlocked = blockedLeft || blockedRight;

        if (verticalBlocked && horizontalBlocked) {
            deadlockedBoxes.push({ x: box.x, y: box.y, index: i });
            deadlockedKeys.add(key);
        }
    }

    return {
        hasDeadlock: deadlockedBoxes.length > 0,
        deadlockedBoxes,
        deadlockedKeys,
    };
}

export function createScopedSokobanStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function buildDefaultRecord() {
        const initialLevel = PRESET_LEVELS[0];
        const parsed = parseAsciiLevel(initialLevel.map);
        return {
            version: SCHEMA_VERSION,
            activeLevelId: initialLevel.id,
            completedLevels: {},
            currentGame: createInitialGameState(parsed),
        };
    }

    function save(record) {
        const serialized = JSON.stringify(record);
        memoryFallback = serialized;
        try {
            storage?.setItem(SOKOBAN_STORAGE_KEY, serialized);
        } catch {
            // Fall back to in-memory copy when storage is restricted
        }
        return record;
    }

    function load() {
        try {
            const raw = storage?.getItem(SOKOBAN_STORAGE_KEY) ?? memoryFallback;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (
                    parsed &&
                    parsed.version === SCHEMA_VERSION &&
                    parsed.currentGame &&
                    Array.isArray(parsed.currentGame.boxes) &&
                    Array.isArray(parsed.currentGame.walls)
                ) {
                    return parsed;
                }
            }
        } catch {
            // Fall through to fresh state
        }

        const fresh = buildDefaultRecord();
        save(fresh);
        return fresh;
    }

    return {
        storageKey: SOKOBAN_STORAGE_KEY,
        load,
        save,
    };
}
export const STORAGE_NAMESPACE = "cradle:tile-merge-2048";
export const TILE_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;
export const BOARD_SIZE = 4;
export const WIN_TILE = 2048;

export function createSeededRng(seed = 1337) {
    let state = (Number(seed) >>> 0) || 1;
    return function nextRandom() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function createEmptyBoard(size = BOARD_SIZE) {
    return Array.from({ length: size }, () => Array(size).fill(0));
}

export function cloneBoard(board) {
    return board.map((row) => row.slice());
}

export function boardsEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let r = 0; r < a.length; r += 1) {
        if (a[r].length !== b[r].length) return false;
        for (let c = 0; c < a[r].length; c += 1) {
            if (a[r][c] !== b[r][c]) return false;
        }
    }
    return true;
}

export function transposeBoard(board) {
    const size = board.length;
    const out = createEmptyBoard(size);
    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
            out[c][r] = board[r][c];
        }
    }
    return out;
}

export function reverseBoardRows(board) {
    return board.map((row) => row.slice().reverse());
}

export function slideAndMergeRowLeft(row) {
    const size = row.length;
    const nonZero = row.filter((v) => v > 0);
    const merged = [];
    let scoreGain = 0;

    let i = 0;
    while (i < nonZero.length) {
        if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
            const value = nonZero[i] * 2;
            merged.push(value);
            scoreGain += value;
            i += 2;
        } else {
            merged.push(nonZero[i]);
            i += 1;
        }
    }

    while (merged.length < size) {
        merged.push(0);
    }

    return { row: merged, scoreGain };
}

export function applySlideMove(board, direction) {
    const dir = String(direction || "").toLowerCase();
    let working = cloneBoard(board);

    if (dir === "right") {
        working = reverseBoardRows(working);
    } else if (dir === "up") {
        working = transposeBoard(working);
    } else if (dir === "down") {
        working = reverseBoardRows(transposeBoard(working));
    } else if (dir !== "left") {
        throw new Error(`Invalid slide direction "${direction}". Allowed: left, right, up, down.`);
    }

    let totalScoreGain = 0;
    const nextRows = working.map((row) => {
        const { row: mergedRow, scoreGain } = slideAndMergeRowLeft(row);
        totalScoreGain += scoreGain;
        return mergedRow;
    });

    let restored = nextRows;
    if (dir === "right") {
        restored = reverseBoardRows(nextRows);
    } else if (dir === "up") {
        restored = transposeBoard(nextRows);
    } else if (dir === "down") {
        restored = transposeBoard(reverseBoardRows(nextRows));
    }

    const moved = !boardsEqual(board, restored);

    return {
        board: restored,
        moved,
        scoreGain: moved ? totalScoreGain : 0,
    };
}

export function getEmptyCells(board) {
    const empty = [];
    for (let r = 0; r < board.length; r += 1) {
        for (let c = 0; c < board[r].length; c += 1) {
            if (board[r][c] === 0) {
                empty.push({ r, c });
            }
        }
    }
    return empty;
}

export function spawnRandomTile(board, rng = Math.random) {
    const next = cloneBoard(board);
    const empty = getEmptyCells(next);
    if (empty.length === 0) {
        return { board: next, spawned: null };
    }

    const idx = Math.floor(rng() * empty.length);
    const { r, c } = empty[idx];
    const value = rng() < 0.9 ? 2 : 4;
    next[r][c] = value;

    return {
        board: next,
        spawned: { r, c, value },
    };
}

export function getMaxTile(board) {
    let maxVal = 0;
    for (let r = 0; r < board.length; r += 1) {
        for (let c = 0; c < board[r].length; c += 1) {
            if (board[r][c] > maxVal) {
                maxVal = board[r][c];
            }
        }
    }
    return maxVal;
}

export function hasWonBoard(board, target = WIN_TILE) {
    return getMaxTile(board) >= target;
}

export function canMoveAnyDirection(board) {
    const size = board.length;
    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
            const val = board[r][c];
            if (val === 0) return true;
            if (c + 1 < size && board[r][c + 1] === val) return true;
            if (r + 1 < size && board[r + 1][c] === val) return true;
        }
    }
    return false;
}

export function createNewGameState(seed = Date.now(), bestScore = 0) {
    const rng = createSeededRng(seed);
    let board = createEmptyBoard(BOARD_SIZE);
    board = spawnRandomTile(board, rng).board;
    board = spawnRandomTile(board, rng).board;

    return {
        version: SCHEMA_VERSION,
        board,
        score: 0,
        bestScore: Math.max(0, Number(bestScore) || 0),
        won: false,
        keepPlaying: false,
        gameOver: false,
        moves: 0,
        previousSnapshot: null,
    };
}

export function stepGameState(state, direction, rng = Math.random) {
    if (state.gameOver) {
        return { state, moved: false };
    }

    const outcome = applySlideMove(state.board, direction);
    if (!outcome.moved) {
        return { state, moved: false };
    }

    const previousSnapshot = {
        board: cloneBoard(state.board),
        score: state.score,
        moves: state.moves,
        won: state.won,
        gameOver: state.gameOver,
    };

    const spawnedResult = spawnRandomTile(outcome.board, rng);
    const nextScore = state.score + outcome.scoreGain;
    const nextBest = Math.max(state.bestScore, nextScore);
    const won = state.won || hasWonBoard(spawnedResult.board);
    const gameOver = !canMoveAnyDirection(spawnedResult.board);

    return {
        moved: true,
        spawned: spawnedResult.spawned,
        scoreGain: outcome.scoreGain,
        state: {
            ...state,
            board: spawnedResult.board,
            score: nextScore,
            bestScore: nextBest,
            won,
            gameOver,
            moves: state.moves + 1,
            previousSnapshot,
        },
    };
}

export function undoLastMove(state) {
    if (!state.previousSnapshot) {
        return state;
    }
    const snap = state.previousSnapshot;
    return {
        ...state,
        board: cloneBoard(snap.board),
        score: snap.score,
        moves: snap.moves,
        won: snap.won,
        gameOver: snap.gameOver,
        previousSnapshot: null,
    };
}

export function createScopedGameStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function save(state) {
        const serialized = JSON.stringify(state);
        memoryFallback = serialized;
        try {
            storage?.setItem(TILE_STORAGE_KEY, serialized);
        } catch {
            return state;
        }
        return state;
    }

    function load() {
        try {
            const raw = storage?.getItem(TILE_STORAGE_KEY) ?? memoryFallback;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (
                    parsed &&
                    parsed.version === SCHEMA_VERSION &&
                    Array.isArray(parsed.board) &&
                    parsed.board.length === BOARD_SIZE
                ) {
                    return parsed;
                }
            }
        } catch {
            return createNewGameState(Date.now(), 0);
        }
        const fresh = createNewGameState(Date.now(), 0);
        save(fresh);
        return fresh;
    }

    return {
        storageKey: TILE_STORAGE_KEY,
        load,
        save,
    };
}
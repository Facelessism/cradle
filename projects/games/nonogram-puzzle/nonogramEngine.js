export const STORAGE_NAMESPACE = "cradle:nonogram-puzzle";
export const NONOGRAM_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;

export const CELL_EMPTY = 0;
export const CELL_FILLED = 1;
export const CELL_CROSSED = 2;

export const PRESET_PUZZLES = Object.freeze({
    heart5: {
        id: "heart5",
        title: "Pixel Heart (5×5)",
        size: 5,
        solution: [
            [0, 1, 0, 1, 0],
            [1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1],
            [0, 1, 1, 1, 0],
            [0, 0, 1, 0, 0],
        ],
    },
    invader5: {
        id: "invader5",
        title: "Space Drone (5×5)",
        size: 5,
        solution: [
            [1, 0, 1, 0, 1],
            [0, 1, 1, 1, 0],
            [1, 1, 0, 1, 1],
            [1, 1, 1, 1, 1],
            [0, 1, 0, 1, 0],
        ],
    },
    rocket10: {
        id: "rocket10",
        title: "Orbital Rocket (10×10)",
        size: 10,
        solution: [
            [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
            [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
            [0, 0, 0, 1, 0, 0, 1, 0, 0, 0],
            [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
            [0, 0, 1, 1, 0, 0, 1, 1, 0, 0],
            [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
            [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
            [1, 1, 0, 1, 1, 1, 1, 0, 1, 1],
            [1, 0, 0, 0, 1, 1, 0, 0, 0, 1],
            [0, 0, 0, 1, 0, 0, 1, 0, 0, 0],
        ],
    },
    anchor10: {
        id: "anchor10",
        title: "Harbor Anchor (10×10)",
        size: 10,
        solution: [
            [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
            [0, 0, 0, 1, 0, 0, 1, 0, 0, 0],
            [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
            [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
            [0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
            [1, 0, 0, 0, 1, 1, 0, 0, 0, 1],
            [1, 1, 0, 0, 1, 1, 0, 0, 1, 1],
            [0, 1, 1, 0, 1, 1, 0, 1, 1, 0],
            [0, 0, 1, 1, 1, 1, 1, 1, 0, 0],
            [0, 0, 0, 1, 1, 1, 1, 0, 0, 0],
        ],
    },
    monitor15: {
        id: "monitor15",
        title: "Workstation Display (15×15)",
        size: 15,
        solution: [
            [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
            [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1],
            [1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1],
            [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1],
            [1, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1],
            [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1],
            [1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1],
            [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
            [0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
            [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        ],
    },
});

export function createSeededRng(seed = 42) {
    let state = (Number(seed) >>> 0) || 1;
    return function nextRandom() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function validateSolutionMatrix(matrix) {
    if (!Array.isArray(matrix) || matrix.length === 0) {
        throw new TypeError("Solution matrix must be a non-empty 2D array.");
    }
    const rows = matrix.length;
    const cols = Array.isArray(matrix[0]) ? matrix[0].length : 0;
    if (cols === 0) {
        throw new TypeError("Solution matrix rows must be non-empty arrays.");
    }

    const normalized = [];
    for (let r = 0; r < rows; r += 1) {
        if (!Array.isArray(matrix[r]) || matrix[r].length !== cols) {
            throw new RangeError(`Row ${r} length mismatch: expected ${cols} columns.`);
        }
        const rowArr = new Array(cols);
        for (let c = 0; c < cols; c += 1) {
            const val = matrix[r][c];
            if (val !== 0 && val !== 1 && typeof val !== "boolean") {
                throw new TypeError(`Invalid cell value at [${r}][${c}]: expected 0 or 1.`);
            }
            rowArr[c] = val ? 1 : 0;
        }
        normalized.push(rowArr);
    }

    return normalized;
}

export function extractLineClues(line) {
    if (!Array.isArray(line)) {
        throw new TypeError("Line input must be an array.");
    }
    const clues = [];
    let runLength = 0;

    for (let i = 0; i < line.length; i += 1) {
        if (line[i] === CELL_FILLED || line[i] === true) {
            runLength += 1;
        } else if (runLength > 0) {
            clues.push(runLength);
            runLength = 0;
        }
    }

    if (runLength > 0) {
        clues.push(runLength);
    }

    return clues.length > 0 ? clues : [0];
}

export function derivePuzzleClues(solutionMatrix) {
    const matrix = validateSolutionMatrix(solutionMatrix);
    const rowCount = matrix.length;
    const colCount = matrix[0].length;

    const rowClues = matrix.map((row) => extractLineClues(row));
    const colClues = [];

    for (let c = 0; c < colCount; c += 1) {
        const columnCells = new Array(rowCount);
        for (let r = 0; r < rowCount; r += 1) {
            columnCells[r] = matrix[r][c];
        }
        colClues.push(extractLineClues(columnCells));
    }

    return {
        rows: rowCount,
        cols: colCount,
        rowClues,
        colClues,
    };
}

export function cluesEqual(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
        return false;
    }
    for (let i = 0; i < a.length; i += 1) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

export function createEmptyPlayerGrid(rows, cols) {
    return Array.from({ length: rows }, () => Array(cols).fill(CELL_EMPTY));
}

export function evaluateBoardState(solutionMatrix, playerGrid) {
    const solution = validateSolutionMatrix(solutionMatrix);
    const { rows, cols, rowClues, colClues } = derivePuzzleClues(solution);

    if (!Array.isArray(playerGrid) || playerGrid.length !== rows) {
        throw new RangeError(`Player grid row count must equal ${rows}.`);
    }

    const rowSatisfied = new Array(rows).fill(false);
    const colSatisfied = new Array(cols).fill(false);
    let totalTargetFilled = 0;
    let correctlyFilled = 0;
    let incorrectFilled = 0;

    for (let r = 0; r < rows; r += 1) {
        if (!Array.isArray(playerGrid[r]) || playerGrid[r].length !== cols) {
            throw new RangeError(`Player grid row ${r} must have ${cols} columns.`);
        }
        const derivedRow = extractLineClues(playerGrid[r]);
        rowSatisfied[r] = cluesEqual(derivedRow, rowClues[r]);

        for (let c = 0; c < cols; c += 1) {
            const target = solution[r][c];
            const cell = playerGrid[r][c];
            if (target === 1) totalTargetFilled += 1;
            if (cell === CELL_FILLED) {
                if (target === 1) correctlyFilled += 1;
                else incorrectFilled += 1;
            }
        }
    }

    for (let c = 0; c < cols; c += 1) {
        const colSlice = new Array(rows);
        for (let r = 0; r < rows; r += 1) {
            colSlice[r] = playerGrid[r][c];
        }
        const derivedCol = extractLineClues(colSlice);
        colSatisfied[c] = cluesEqual(derivedCol, colClues[c]);
    }

    const allRowsSatisfied = rowSatisfied.every(Boolean);
    const allColsSatisfied = colSatisfied.every(Boolean);
    const solved = allRowsSatisfied && allColsSatisfied;

    return {
        solved,
        rowClues,
        colClues,
        rowSatisfied,
        colSatisfied,
        correctlyFilled,
        incorrectFilled,
        totalTargetFilled,
        completionRatio:
            totalTargetFilled > 0
                ? Math.min(1, correctlyFilled / totalTargetFilled)
                : 1,
    };
}

export function generateRandomPuzzle(size = 10, seed = 101, density = 0.56) {
    const dim = Math.max(5, Math.min(15, Math.floor(Number(size) || 10)));
    const rng = createSeededRng(seed);
    const threshold = Math.max(0.25, Math.min(0.8, Number(density)));
    const halfCols = Math.ceil(dim / 2);

    const solution = Array.from({ length: dim }, () => Array(dim).fill(0));
    let totalFilled = 0;

    for (let r = 0; r < dim; r += 1) {
        for (let c = 0; c < halfCols; c += 1) {
            const bit = rng() < threshold ? 1 : 0;
            const mirrorC = dim - 1 - c;
            solution[r][c] = bit;
            solution[r][mirrorC] = bit;
            totalFilled += c === mirrorC ? bit : bit * 2;
        }
    }

    if (totalFilled === 0) {
        solution[Math.floor(dim / 2)][Math.floor(dim / 2)] = 1;
    }

    return {
        id: `random-${dim}-${seed}`,
        title: `Generated Symmetric (${dim}×${dim})`,
        size: dim,
        solution,
    };
}

export function createNonogramStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function saveState(payload) {
        const serialized = JSON.stringify(payload);
        memoryFallback = serialized;
        try {
            storage?.setItem(NONOGRAM_STORAGE_KEY, serialized);
        } catch {
            // Fall back to in-memory copy when storage is restricted
        }
        return payload;
    }

    function loadState() {
        try {
            const raw = storage?.getItem(NONOGRAM_STORAGE_KEY) ?? memoryFallback;
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.solution) || !Array.isArray(parsed.playerGrid)) {
                return null;
            }
            validateSolutionMatrix(parsed.solution);
            return parsed;
        } catch {
            return null;
        }
    }

    function clearState() {
        memoryFallback = null;
        try {
            storage?.removeItem(NONOGRAM_STORAGE_KEY);
        } catch {
            // Ignore storage errors
        }
    }

    return {
        storageKey: NONOGRAM_STORAGE_KEY,
        saveState,
        loadState,
        clearState,
    };
}
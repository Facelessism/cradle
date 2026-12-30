export const RULESETS = Object.freeze({
    life: {
        id: "life",
        name: "Conway's Life (B3/S23)",
        birth: [3],
        survive: [2, 3],
    },
    highlife: {
        id: "highlife",
        name: "HighLife (B36/S23)",
        birth: [3, 6],
        survive: [2, 3],
    },
    seeds: {
        id: "seeds",
        name: "Seeds (B2/S)",
        birth: [2],
        survive: [],
    },
    daynight: {
        id: "daynight",
        name: "Day & Night (B3678/S34678)",
        birth: [3, 6, 7, 8],
        survive: [3, 4, 6, 7, 8],
    },
});

export const PATTERNS = Object.freeze({
    glider: {
        name: "Glider",
        rle: "3o$o$bo!",
        cells: [
            [0, 1],
            [1, 2],
            [2, 0],
            [2, 1],
            [2, 2],
        ],
    },
    blinker: {
        name: "Blinker (Period 2)",
        cells: [
            [0, 0],
            [0, 1],
            [0, 2],
        ],
    },
    toad: {
        name: "Toad (Period 2)",
        cells: [
            [0, 1],
            [0, 2],
            [0, 3],
            [1, 0],
            [1, 1],
            [1, 2],
        ],
    },
    pulsar: {
        name: "Pulsar (Period 3)",
        cells: [
            [0, 2], [0, 3], [0, 4], [0, 8], [0, 9], [0, 10],
            [2, 0], [2, 5], [2, 7], [2, 12],
            [3, 0], [3, 5], [3, 7], [3, 12],
            [4, 0], [4, 5], [4, 7], [4, 12],
            [5, 2], [5, 3], [5, 4], [5, 8], [5, 9], [5, 10],
            [7, 2], [7, 3], [7, 4], [7, 8], [7, 9], [7, 10],
            [8, 0], [8, 5], [8, 7], [8, 12],
            [9, 0], [9, 5], [9, 7], [9, 12],
            [10, 0], [10, 5], [10, 7], [10, 12],
            [12, 2], [12, 3], [12, 4], [12, 8], [12, 9], [12, 10],
        ],
    },
    gliderGun: {
        name: "Gosper Glider Gun",
        cells: [
            [5, 1], [5, 2], [6, 1], [6, 2],
            [5, 11], [6, 11], [7, 11], [4, 12], [8, 12], [3, 13], [9, 13], [3, 14], [9, 14], [6, 15], [4, 16], [8, 16], [5, 17], [6, 17], [7, 17], [6, 18],
            [3, 21], [4, 21], [5, 21], [3, 22], [4, 22], [5, 22], [2, 23], [6, 23], [1, 25], [2, 25], [6, 25], [7, 25],
            [3, 35], [4, 35], [3, 36], [4, 36],
        ],
    },
});

export function createGrid(rows, cols) {
    return {
        rows,
        cols,
        cells: new Uint8Array(rows * cols),
    };
}

export function cloneGrid(grid) {
    return {
        rows: grid.rows,
        cols: grid.cols,
        cells: new Uint8Array(grid.cells),
    };
}

export function getCell(grid, r, c) {
    if (r < 0 || r >= grid.rows || c < 0 || c >= grid.cols) return 0;
    return grid.cells[r * grid.cols + c];
}

export function setCell(grid, r, c, value) {
    if (r < 0 || r >= grid.rows || c < 0 || c >= grid.cols) return grid;
    const next = cloneGrid(grid);
    next.cells[r * next.cols + c] = value ? 1 : 0;
    return next;
}

export function countPopulation(grid) {
    let total = 0;
    for (let i = 0; i < grid.cells.length; i += 1) {
        total += grid.cells[i];
    }
    return total;
}

export function countNeighbors(grid, r, c, wrap = true) {
    let count = 0;
    for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
            if (dr === 0 && dc === 0) continue;
            let nr = r + dr;
            let nc = c + dc;
            if (wrap) {
                if (nr < 0) nr = grid.rows - 1;
                else if (nr >= grid.rows) nr = 0;
                if (nc < 0) nc = grid.cols - 1;
                else if (nc >= grid.cols) nc = 0;
            } else if (nr < 0 || nr >= grid.rows || nc < 0 || nc >= grid.cols) {
                continue;
            }
            count += grid.cells[nr * grid.cols + nc];
        }
    }
    return count;
}

export function stepGrid(grid, options = {}) {
    const ruleKey = options.rule || "life";
    const rule = RULESETS[ruleKey] || RULESETS.life;
    const wrap = options.wrap !== false;

    const birthSet = new Set(rule.birth);
    const surviveSet = new Set(rule.survive);
    const nextCells = new Uint8Array(grid.rows * grid.cols);

    let births = 0;
    let deaths = 0;

    for (let r = 0; r < grid.rows; r += 1) {
        for (let c = 0; c < grid.cols; c += 1) {
            const idx = r * grid.cols + c;
            const alive = grid.cells[idx] === 1;
            const neighbors = countNeighbors(grid, r, c, wrap);
            const nextAlive = alive ? surviveSet.has(neighbors) : birthSet.has(neighbors);

            if (nextAlive) {
                nextCells[idx] = 1;
                if (!alive) births += 1;
            } else if (alive) {
                deaths += 1;
            }
        }
    }

    return {
        grid: {
            rows: grid.rows,
            cols: grid.cols,
            cells: nextCells,
        },
        births,
        deaths,
        population: countPopulation({ rows: grid.rows, cols: grid.cols, cells: nextCells }),
    };
}

export function stampPattern(grid, patternId, offsetRow = 0, offsetCol = 0) {
    const pattern = PATTERNS[patternId];
    if (!pattern) return cloneGrid(grid);
    const next = cloneGrid(grid);
    for (const [r, c] of pattern.cells) {
        const tr = offsetRow + r;
        const tc = offsetCol + c;
        if (tr >= 0 && tr < next.rows && tc >= 0 && tc < next.cols) {
            next.cells[tr * next.cols + tc] = 1;
        }
    }
    return next;
}

export function randomizeGrid(rows, cols, density = 0.25, seed = 42) {
    const grid = createGrid(rows, cols);
    let state = seed >>> 0;
    const rand = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
    for (let i = 0; i < grid.cells.length; i += 1) {
        grid.cells[i] = rand() < density ? 1 : 0;
    }
    return grid;
}

export function hashGrid(grid) {
    let hash = 2166136261;
    for (let i = 0; i < grid.cells.length; i += 1) {
        hash ^= grid.cells[i];
        hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash.toString(16).padStart(8, "0");
}
export const DEFAULT_ROWS = 16;
export const DEFAULT_COLS = 24;

export const CELL_TYPES = Object.freeze({
  EMPTY: 0,
  WALL: 1,
  WEIGHTED: 2,
});

export function cellKey(r, c) {
  return `${r},${c}`;
}

export function createEmptyGrid(rows = DEFAULT_ROWS, cols = DEFAULT_COLS) {
  return Array.from({ length: rows }, () => Array(cols).fill(CELL_TYPES.EMPTY));
}

export function cloneGrid(grid) {
  return grid.map((row) => row.slice());
}

export function getCellCost(grid, r, c, weightCost = 4) {
  if (grid[r][c] === CELL_TYPES.WEIGHTED) {
    return Math.max(1, Number(weightCost) || 4);
  }
  return 1;
}

export function isWalkable(grid, r, c) {
  return (
    r >= 0 &&
    r < grid.length &&
    c >= 0 &&
    c < grid[0].length &&
    grid[r][c] !== CELL_TYPES.WALL
  );
}

export function computeHeuristic(r1, c1, r2, c2, name = "manhattan") {
  const dr = Math.abs(r1 - r2);
  const dc = Math.abs(c1 - c2);
  if (name === "euclidean") {
    return Math.hypot(dr, dc);
  }
  if (name === "octile") {
    const minD = Math.min(dr, dc);
    const maxD = Math.max(dr, dc);
    return (maxD - minD) + Math.SQRT2 * minD;
  }
  return dr + dc;
}

export class MinPriorityQueue {
  constructor(compareFn) {
    this.heap = [];
    this.compare = compareFn || ((a, b) => a.priority - b.priority);
  }

  get size() {
    return this.heap.length;
  }

  push(item) {
    this.heap.push(item);
    this._siftUp(this.heap.length - 1);
  }

  pop() {
    if (this.heap.length === 0) return null;
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._siftDown(0);
    }
    return top;
  }

  _siftUp(index) {
    let i = index;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.compare(this.heap[i], this.heap[parent]) < 0) {
        const tmp = this.heap[i];
        this.heap[i] = this.heap[parent];
        this.heap[parent] = tmp;
        i = parent;
      } else {
        break;
      }
    }
  }

  _siftDown(index) {
    let i = index;
    const n = this.heap.length;
    while (true) {
      const left = 2 * i + 1;
      const right = 2 * i + 2;
      let smallest = i;

      if (left < n && this.compare(this.heap[left], this.heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < n && this.compare(this.heap[right], this.heap[smallest]) < 0) {
        smallest = right;
      }
      if (smallest !== i) {
        const tmp = this.heap[i];
        this.heap[i] = this.heap[smallest];
        this.heap[smallest] = tmp;
        i = smallest;
      } else {
        break;
      }
    }
  }
}

function getNeighbors(grid, r, c, allowDiagonal = false) {
  const dirs = allowDiagonal
    ? [
        [-1, 0, 1],
        [1, 0, 1],
        [0, -1, 1],
        [0, 1, 1],
        [-1, -1, Math.SQRT2],
        [-1, 1, Math.SQRT2],
        [1, -1, Math.SQRT2],
        [1, 1, Math.SQRT2],
      ]
    : [
        [-1, 0, 1],
        [1, 0, 1],
        [0, -1, 1],
        [0, 1, 1],
      ];

  const out = [];
  for (const [dr, dc, stepFactor] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (!isWalkable(grid, nr, nc)) continue;
    if (allowDiagonal && dr !== 0 && dc !== 0) {
      if (!isWalkable(grid, r + dr, c) && !isWalkable(grid, r, c + dc)) {
        continue;
      }
    }
    out.push({ r: nr, c: nc, stepFactor });
  }
  return out;
}

function reconstructPath(cameFrom, endKey) {
  const path = [];
  let cursor = endKey;
  while (cursor) {
    const [r, c] = cursor.split(",").map(Number);
    path.push({ r, c });
    cursor = cameFrom.get(cursor) || null;
  }
  path.reverse();
  return path;
}

export function runPathfinder(grid, start, goal, options = {}) {
  const algorithm = String(options.algorithm || "astar").toLowerCase();
  const heuristicName = String(options.heuristic || "manhattan").toLowerCase();
  const allowDiagonal = Boolean(options.allowDiagonal);
  const weightCost = Number(options.weightCost ?? 4);

  if (!isWalkable(grid, start.r, start.c) || !isWalkable(grid, goal.r, goal.c)) {
    return {
      algorithm,
      heuristic: heuristicName,
      found: false,
      path: [],
      visitedOrder: [],
      visitedCount: 0,
      totalCost: Infinity,
      steps: [],
    };
  }

  const startKey = cellKey(start.r, start.c);
  const goalKey = cellKey(goal.r, goal.c);

  const visitedOrder = [];
  const closedSet = new Set();
  const cameFrom = new Map();
  const gScore = new Map([[startKey, 0]]);
  const steps = [];

  if (algorithm === "bfs") {
    const queue = [{ r: start.r, c: start.c, key: startKey }];
    const seen = new Set([startKey]);
    let head = 0;

    while (head < queue.length) {
      const current = queue[head++];
      visitedOrder.push({ r: current.r, c: current.c });
      steps.push({ r: current.r, c: current.c, g: gScore.get(current.key) });

      if (current.key === goalKey) {
        const path = reconstructPath(cameFrom, goalKey);
        return {
          algorithm,
          heuristic: "none",
          found: true,
          path,
          visitedOrder,
          visitedCount: visitedOrder.length,
          totalCost: path.length - 1,
          steps,
        };
      }

      for (const n of getNeighbors(grid, current.r, current.c, allowDiagonal)) {
        const nKey = cellKey(n.r, n.c);
        if (seen.has(nKey)) continue;
        seen.add(nKey);
        cameFrom.set(nKey, current.key);
        gScore.set(nKey, gScore.get(current.key) + 1);
        queue.push({ r: n.r, c: n.c, key: nKey });
      }
    }

    return {
      algorithm,
      heuristic: "none",
      found: false,
      path: [],
      visitedOrder,
      visitedCount: visitedOrder.length,
      totalCost: Infinity,
      steps,
    };
  }

  const pq = new MinPriorityQueue((a, b) => {
    if (a.f !== b.f) return a.f - b.f;
    if (a.h !== b.h) return a.h - b.h;
    return a.seq - b.seq;
  });

  let seq = 0;
  const h0 =
    algorithm === "dijkstra"
      ? 0
      : computeHeuristic(start.r, start.c, goal.r, goal.c, heuristicName);
  pq.push({ r: start.r, c: start.c, key: startKey, g: 0, h: h0, f: h0, seq: seq++ });

  while (pq.size > 0) {
    const current = pq.pop();
    if (closedSet.has(current.key)) continue;
    closedSet.add(current.key);
    visitedOrder.push({ r: current.r, c: current.c });
    steps.push({ r: current.r, c: current.c, g: current.g, h: current.h, f: current.f });

    if (current.key === goalKey) {
      const path = reconstructPath(cameFrom, goalKey);
      return {
        algorithm,
        heuristic: algorithm === "dijkstra" ? "none" : heuristicName,
        found: true,
        path,
        visitedOrder,
        visitedCount: visitedOrder.length,
        totalCost: gScore.get(goalKey),
        steps,
      };
    }

    for (const n of getNeighbors(grid, current.r, current.c, allowDiagonal)) {
      const nKey = cellKey(n.r, n.c);
      if (closedSet.has(nKey)) continue;

      const moveCost = getCellCost(grid, n.r, n.c, weightCost) * n.stepFactor;
      const tentativeG = current.g + moveCost;
      const prevG = gScore.has(nKey) ? gScore.get(nKey) : Infinity;

      if (tentativeG < prevG) {
        cameFrom.set(nKey, current.key);
        gScore.set(nKey, tentativeG);
        const h =
          algorithm === "dijkstra"
            ? 0
            : computeHeuristic(n.r, n.c, goal.r, goal.c, heuristicName);
        pq.push({
          r: n.r,
          c: n.c,
          key: nKey,
          g: tentativeG,
          h,
          f: tentativeG + h,
          seq: seq++,
        });
      }
    }
  }

  return {
    algorithm,
    heuristic: algorithm === "dijkstra" ? "none" : heuristicName,
    found: false,
    path: [],
    visitedOrder,
    visitedCount: visitedOrder.length,
    totalCost: Infinity,
    steps,
  };
}

export function buildPresetGrid(name = "barrier", rows = DEFAULT_ROWS, cols = DEFAULT_COLS) {
  const grid = createEmptyGrid(rows, cols);
  if (name === "swamp") {
    for (let r = 3; r < rows - 3; r += 1) {
      for (let c = 8; c < 15; c += 1) {
        grid[r][c] = CELL_TYPES.WEIGHTED;
      }
    }
    return grid;
  }

  for (let r = 2; r < rows - 2; r += 1) {
    if (r === Math.floor(rows / 2)) continue;
    grid[r][10] = CELL_TYPES.WALL;
  }
  for (let r = 4; r < rows - 4; r += 1) {
    grid[r][16] = CELL_TYPES.WEIGHTED;
    grid[r][17] = CELL_TYPES.WEIGHTED;
  }
  return grid;
}
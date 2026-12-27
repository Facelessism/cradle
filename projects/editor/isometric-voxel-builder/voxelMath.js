export const STORAGE_NAMESPACE = "cradle:isometric-voxel-builder";
export const VOXEL_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;

export const DEFAULT_GRID_SIZE = 10;
export const DEFAULT_MAX_HEIGHT = 10;

export const DEFAULT_PALETTE = Object.freeze([
    "#38bdf8",
    "#0284c7",
    "#22c55e",
    "#15803d",
    "#f59e0b",
    "#ea580c",
    "#ef4444",
    "#f43f5e",
    "#a855f7",
    "#64748b",
    "#e2e8f0",
    "#78350f",
]);

export function voxelKey(x, y, z) {
    return `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
}

export function parseVoxelKey(key) {
    const parts = String(key).split(",");
    if (parts.length !== 3) {
        throw new SyntaxError(`Invalid voxel key "${key}".`);
    }
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    const z = Number(parts[2]);
    if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z)) {
        throw new TypeError(`Voxel coordinates must be integers in "${key}".`);
    }
    return { x, y, z };
}

export function hexToRgb(hex) {
    const clean = String(hex || "#38bdf8").trim().replace(/^#/, "");
    const full =
        clean.length === 3
            ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
            : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) {
        return { r: 56, g: 189, b: 248 };
    }
    return {
        r: parseInt(full.slice(0, 2), 16),
        g: parseInt(full.slice(2, 4), 16),
        b: parseInt(full.slice(4, 6), 16),
    };
}

export function rgbToHex(r, g, b) {
    const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
    return `#${[clamp(r), clamp(g), clamp(b)]
        .map((v) => v.toString(16).padStart(2, "0"))
        .join("")}`;
}

export function shadeFaceColor(hexColor, luminanceFactor) {
    const { r, g, b } = hexToRgb(hexColor);
    const factor = Math.max(0.15, Math.min(1.4, Number(luminanceFactor)));
    return rgbToHex(r * factor, g * factor, b * factor);
}

export function computeVoxelFaceColors(hexColor) {
    return {
        top: shadeFaceColor(hexColor, 1.12),
        left: shadeFaceColor(hexColor, 0.86),
        right: shadeFaceColor(hexColor, 0.66),
        stroke: shadeFaceColor(hexColor, 0.48),
    };
}

export function projectIso(x, y, z, options = {}) {
    const tileWidth = Number(options.tileWidth ?? 44);
    const tileHeight = Number(options.tileHeight ?? 22);
    const elevationStep = Number(options.elevationStep ?? 24);
    const originX = Number(options.originX ?? 340);
    const originY = Number(options.originY ?? 150);

    return {
        sx: originX + (x - y) * (tileWidth / 2),
        sy: originY + (x + y) * (tileHeight / 2) - z * elevationStep,
    };
}

export function screenToIsoGround(sx, sy, options = {}) {
    const tileWidth = Number(options.tileWidth ?? 44);
    const tileHeight = Number(options.tileHeight ?? 22);
    const originX = Number(options.originX ?? 340);
    const originY = Number(options.originY ?? 150);

    const dx = sx - originX;
    const dy = sy - originY;
    const halfW = tileWidth / 2;
    const halfH = tileHeight / 2;

    const gx = (dy / halfH + dx / halfW) / 2;
    const gy = (dy / halfH - dx / halfW) / 2;

    return {
        x: Math.floor(gx),
        y: Math.floor(gy),
    };
}

export function sortVoxelsPainterOrder(voxels) {
    return voxels.slice().sort((a, b) => {
        const depthA = a.x + a.y;
        const depthB = b.x + b.y;
        if (depthA !== depthB) return depthA - depthB;
        if (a.z !== b.z) return a.z - b.z;
        if (a.x !== b.x) return a.x - b.x;
        return a.y - b.y;
    });
}

export function rotateVoxelCoord90(x, y, z, gridSize, direction = "cw") {
    const maxIdx = Math.max(0, Math.floor(gridSize) - 1);
    if (direction === "ccw") {
        return { x: y, y: maxIdx - x, z };
    }
    return { x: maxIdx - y, y: x, z };
}

export function rotateVoxelMap90(voxelRecord, gridSize, direction = "cw") {
    const rotated = {};
    for (const [key, color] of Object.entries(voxelRecord || {})) {
        const { x, y, z } = parseVoxelKey(key);
        const next = rotateVoxelCoord90(x, y, z, gridSize, direction);
        rotated[voxelKey(next.x, next.y, next.z)] = color;
    }
    return rotated;
}

export function getVoxelListFromRecord(voxelRecord) {
    const list = [];
    for (const [key, color] of Object.entries(voxelRecord || {})) {
        const { x, y, z } = parseVoxelKey(key);
        list.push({ x, y, z, color });
    }
    return list;
}

export function getVoxelFacePolygons(voxel, projectionOptions = {}) {
    const { x, y, z } = voxel;
    const topN = projectIso(x, y, z + 1, projectionOptions);
    const topE = projectIso(x + 1, y, z + 1, projectionOptions);
    const topS = projectIso(x + 1, y + 1, z + 1, projectionOptions);
    const topW = projectIso(x, y + 1, z + 1, projectionOptions);

    const botE = projectIso(x + 1, y, z, projectionOptions);
    const botS = projectIso(x + 1, y + 1, z, projectionOptions);
    const botW = projectIso(x, y + 1, z, projectionOptions);

    return {
        top: [topN, topE, topS, topW],
        left: [topW, topS, botS, botW],
        right: [topS, topE, botE, botS],
    };
}

export function buildPresetDiorama(name = "cottage", gridSize = DEFAULT_GRID_SIZE) {
    const map = {};
    const set = (x, y, z, color) => {
        if (x >= 0 && y >= 0 && x < gridSize && y < gridSize && z >= 0) {
            map[voxelKey(x, y, z)] = color;
        }
    };

    if (name === "island") {
        for (let x = 2; x <= 7; x += 1) {
            for (let y = 2; y <= 7; y += 1) {
                set(x, y, 0, "#78350f");
                set(x, y, 1, "#22c55e");
            }
        }
        set(4, 4, 2, "#78350f");
        set(4, 4, 3, "#78350f");
        for (let dx = -1; dx <= 1; dx += 1) {
            for (let dy = -1; dy <= 1; dy += 1) {
                set(4 + dx, 4 + dy, 4, "#15803d");
            }
        }
        set(4, 4, 5, "#22c55e");
        set(6, 5, 2, "#38bdf8");
        set(6, 6, 2, "#0284c7");
        return map;
    }

    for (let x = 2; x <= 6; x += 1) {
        for (let y = 2; y <= 6; y += 1) {
            set(x, y, 0, "#22c55e");
        }
    }
    for (let x = 3; x <= 5; x += 1) {
        for (let y = 3; y <= 5; y += 1) {
            set(x, y, 1, "#e2e8f0");
            set(x, y, 2, "#e2e8f0");
        }
    }
    for (let x = 3; x <= 5; x += 1) {
        for (let y = 3; y <= 5; y += 1) {
            set(x, y, 3, "#ef4444");
        }
    }
    set(4, 4, 4, "#f43f5e");
    set(4, 5, 1, "#78350f");
    set(3, 5, 2, "#38bdf8");
    return map;
}

export function renderDioramaSvg(voxelRecord, options = {}) {
    const width = Number(options.width ?? 680);
    const height = Number(options.height ?? 500);
    const gridSize = Number(options.gridSize ?? DEFAULT_GRID_SIZE);
    const proj = {
        tileWidth: Number(options.tileWidth ?? 44),
        tileHeight: Number(options.tileHeight ?? 22),
        elevationStep: Number(options.elevationStep ?? 24),
        originX: width / 2,
        originY: Number(options.originY ?? 150),
    };

    const voxels = sortVoxelsPainterOrder(getVoxelListFromRecord(voxelRecord));
    const lines = [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Isometric voxel diorama">`,
        `  <rect width="${width}" height="${height}" fill="#090e1c" />`,
    ];

    const baseN = projectIso(0, 0, 0, proj);
    const baseE = projectIso(gridSize, 0, 0, proj);
    const baseS = projectIso(gridSize, gridSize, 0, proj);
    const baseW = projectIso(0, gridSize, 0, proj);
    lines.push(
        `  <polygon points="${baseN.sx},${baseN.sy} ${baseE.sx},${baseE.sy} ${baseS.sx},${baseS.sy} ${baseW.sx},${baseW.sy}" fill="rgba(148,163,184,0.08)" stroke="rgba(148,163,184,0.35)" stroke-width="1" />`
    );

    for (const v of voxels) {
        const faces = getVoxelFacePolygons(v, proj);
        const colors = computeVoxelFaceColors(v.color);
        const fmt = (pts) => pts.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(" ");
        lines.push(
            `  <polygon points="${fmt(faces.left)}" fill="${colors.left}" stroke="${colors.stroke}" stroke-width="0.6" />`,
            `  <polygon points="${fmt(faces.right)}" fill="${colors.right}" stroke="${colors.stroke}" stroke-width="0.6" />`,
            `  <polygon points="${fmt(faces.top)}" fill="${colors.top}" stroke="${colors.stroke}" stroke-width="0.6" />`
        );
    }

    lines.push("</svg>");
    return lines.join("\n");
}

export function createScopedVoxelStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function buildDefaultState() {
        return {
            version: SCHEMA_VERSION,
            gridSize: DEFAULT_GRID_SIZE,
            activeColor: DEFAULT_PALETTE[0],
            activeLayer: 0,
            voxels: buildPresetDiorama("cottage", DEFAULT_GRID_SIZE),
        };
    }

    function save(state) {
        const serialized = JSON.stringify(state);
        memoryFallback = serialized;
        try {
            storage?.setItem(VOXEL_STORAGE_KEY, serialized);
        } catch {
            return state;
        }
        return state;
    }

    function load() {
        try {
            const raw = storage?.getItem(VOXEL_STORAGE_KEY) ?? memoryFallback;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (
                    parsed &&
                    parsed.version === SCHEMA_VERSION &&
                    parsed.voxels &&
                    typeof parsed.voxels === "object"
                ) {
                    return parsed;
                }
            }
        } catch {
            return buildDefaultState();
        }
        const fresh = buildDefaultState();
        save(fresh);
        return fresh;
    }

    return {
        storageKey: VOXEL_STORAGE_KEY,
        load,
        save,
    };
}
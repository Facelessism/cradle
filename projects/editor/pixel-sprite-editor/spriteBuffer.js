export const STORAGE_NAMESPACE = "cradle:pixel-sprite-editor";
export const SPRITE_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;

export const ALLOWED_GRID_SIZES = new Set([8, 16, 32]);

export const DEFAULT_PALETTE = Object.freeze([
    "#0f172a",
    "#f8fafc",
    "#ef4444",
    "#f97316",
    "#eab308",
    "#22c55e",
    "#06b6d4",
    "#3b82f6",
    "#8b5cf6",
    "#ec4899",
    "#94a3b8",
    "#78350f",
]);

export function normalizeHexColor(color) {
    if (color === null || color === undefined || color === "") {
        return null;
    }
    const str = String(color).trim().toLowerCase();
    if (str === "transparent") return null;
    if (/^#[0-9a-f]{6}$/.test(str)) {
        return str;
    }
    if (/^#[0-9a-f]{3}$/.test(str)) {
        const r = str[1];
        const g = str[2];
        const b = str[3];
        return `#${r}${r}${g}${g}${b}${b}`;
    }
    throw new SyntaxError(`Invalid hex color "${color}": expected #RRGGBB or null.`);
}

export function createPixelGrid(width = 16, height = 16, fillColor = null) {
    const w = Math.floor(Number(width));
    const h = Math.floor(Number(height));
    if (!Number.isInteger(w) || w < 1 || w > 64 || !Number.isInteger(h) || h < 1 || h > 64) {
        throw new RangeError(`Invalid sprite dimensions ${width}x${height}: expected 1..64.`);
    }
    const normalizedFill = normalizeHexColor(fillColor);
    return Array.from({ length: h }, () => Array(w).fill(normalizedFill));
}

export function clonePixelGrid(grid) {
    if (!Array.isArray(grid) || grid.length === 0 || !Array.isArray(grid[0])) {
        throw new TypeError("Pixel grid must be a non-empty 2D array.");
    }
    const width = grid[0].length;
    return grid.map((row, r) => {
        if (!Array.isArray(row) || row.length !== width) {
            throw new RangeError(`Row ${r} width mismatch: expected ${width}.`);
        }
        return row.map((cell) => normalizeHexColor(cell));
    });
}

export function setPixelImmutable(grid, x, y, color, options = {}) {
    const next = clonePixelGrid(grid);
    const height = next.length;
    const width = next[0].length;
    const px = Math.floor(Number(x));
    const py = Math.floor(Number(y));

    if (px < 0 || py < 0 || px >= width || py >= height) {
        return next;
    }

    const normalized = normalizeHexColor(color);
    const mirrorX = Boolean(options.mirrorX);
    const mirrorY = Boolean(options.mirrorY);

    const targets = [[px, py]];
    if (mirrorX) {
        targets.push([width - 1 - px, py]);
    }
    if (mirrorY) {
        targets.push([px, height - 1 - py]);
    }
    if (mirrorX && mirrorY) {
        targets.push([width - 1 - px, height - 1 - py]);
    }

    for (const [tx, ty] of targets) {
        next[ty][tx] = normalized;
    }

    return next;
}

export function scanlineFloodFill(grid, startX, startY, replacementColor) {
    const next = clonePixelGrid(grid);
    const height = next.length;
    const width = next[0].length;
    const sx = Math.floor(Number(startX));
    const sy = Math.floor(Number(startY));

    if (sx < 0 || sy < 0 || sx >= width || sy >= height) {
        return next;
    }

    const targetColor = next[sy][sx];
    const fillColor = normalizeHexColor(replacementColor);
    if (targetColor === fillColor) {
        return next;
    }

    const visited = Array.from({ length: height }, () => new Uint8Array(width));
    const stack = [[sx, sy]];

    while (stack.length > 0) {
        const [seedX, y] = stack.pop();
        if (visited[y][seedX] || next[y][seedX] !== targetColor) {
            continue;
        }

        let left = seedX;
        while (left > 0 && next[y][left - 1] === targetColor && !visited[y][left - 1]) {
            left -= 1;
        }

        let right = seedX;
        while (
            right < width - 1 &&
            next[y][right + 1] === targetColor &&
            !visited[y][right + 1]
        ) {
            right += 1;
        }

        let spanAbove = false;
        let spanBelow = false;

        for (let x = left; x <= right; x += 1) {
            next[y][x] = fillColor;
            visited[y][x] = 1;

            if (y > 0) {
                const matchAbove = next[y - 1][x] === targetColor && !visited[y - 1][x];
                if (!spanAbove && matchAbove) {
                    stack.push([x, y - 1]);
                    spanAbove = true;
                } else if (spanAbove && !matchAbove) {
                    spanAbove = false;
                }
            }

            if (y < height - 1) {
                const matchBelow = next[y + 1][x] === targetColor && !visited[y + 1][x];
                if (!spanBelow && matchBelow) {
                    stack.push([x, y + 1]);
                    spanBelow = true;
                } else if (spanBelow && !matchBelow) {
                    spanBelow = false;
                }
            }
        }
    }

    return next;
}

export function flipGridHorizontal(grid) {
    const next = clonePixelGrid(grid);
    return next.map((row) => row.slice().reverse());
}

export function flipGridVertical(grid) {
    const next = clonePixelGrid(grid);
    return next.slice().reverse();
}

export function rotateGrid90Clockwise(grid) {
    const src = clonePixelGrid(grid);
    const srcH = src.length;
    const srcW = src[0].length;
    const rotated = Array.from({ length: srcW }, () => Array(srcH).fill(null));

    for (let r = 0; r < srcH; r += 1) {
        for (let c = 0; c < srcW; c += 1) {
            rotated[c][srcH - 1 - r] = src[r][c];
        }
    }
    return rotated;
}

export function packSpriteSheet(frames, options = {}) {
    if (!Array.isArray(frames) || frames.length === 0) {
        throw new Error("packSpriteSheet requires at least one frame.");
    }

    const normalizedFrames = frames.map((f) => clonePixelGrid(f));
    const frameHeight = normalizedFrames[0].length;
    const frameWidth = normalizedFrames[0][0].length;

    for (let i = 1; i < normalizedFrames.length; i += 1) {
        if (
            normalizedFrames[i].length !== frameHeight ||
            normalizedFrames[i][0].length !== frameWidth
        ) {
            throw new RangeError("All frames in a sprite sheet must share identical dimensions.");
        }
    }

    const padding = Math.max(0, Math.floor(Number(options.padding ?? 0)));
    const sheetWidth =
        normalizedFrames.length * frameWidth + Math.max(0, normalizedFrames.length - 1) * padding;
    const sheetHeight = frameHeight;
    const compositeGrid = createPixelGrid(sheetWidth, sheetHeight, null);

    const atlasFrames = [];
    for (let idx = 0; idx < normalizedFrames.length; idx += 1) {
        const offsetX = idx * (frameWidth + padding);
        const frame = normalizedFrames[idx];

        for (let r = 0; r < frameHeight; r += 1) {
            for (let c = 0; c < frameWidth; c += 1) {
                compositeGrid[r][offsetX + c] = frame[r][c];
            }
        }

        atlasFrames.push({
            name: `frame_${idx}`,
            index: idx,
            x: offsetX,
            y: 0,
            width: frameWidth,
            height: frameHeight,
        });
    }

    return {
        meta: {
            generator: "Cradle Pixel-Art Sprite & Tilemap Sheet Editor",
            frameCount: normalizedFrames.length,
            frameWidth,
            frameHeight,
            padding,
            sheetWidth,
            sheetHeight,
        },
        compositeGrid,
        atlas: {
            frames: atlasFrames,
        },
    };
}

export function createDefaultSpriteState(size = 16) {
    const dim = ALLOWED_GRID_SIZES.has(Number(size)) ? Number(size) : 16;
    return {
        version: SCHEMA_VERSION,
        size: dim,
        activeColor: DEFAULT_PALETTE[0],
        palette: [...DEFAULT_PALETTE],
        mirrorX: false,
        mirrorY: false,
        fps: 6,
        activeFrameIndex: 0,
        frames: [createPixelGrid(dim, dim, null)],
    };
}

export function createScopedSpriteStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function save(state) {
        const serialized = JSON.stringify(state);
        memoryFallback = serialized;
        try {
            storage?.setItem(SPRITE_STORAGE_KEY, serialized);
        } catch {
            // Fall back to in-memory copy when storage is restricted
        }
        return state;
    }

    function load() {
        try {
            const raw = storage?.getItem(SPRITE_STORAGE_KEY) ?? memoryFallback;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (
                    parsed &&
                    parsed.version === SCHEMA_VERSION &&
                    Array.isArray(parsed.frames) &&
                    parsed.frames.length > 0
                ) {
                    parsed.frames = parsed.frames.map((frame) => clonePixelGrid(frame));
                    parsed.size = parsed.frames[0].length;
                    parsed.activeFrameIndex = Math.max(
                        0,
                        Math.min(parsed.frames.length - 1, Number(parsed.activeFrameIndex) || 0)
                    );
                    return parsed;
                }
            }
        } catch {
            // Fall through to default state
        }

        const fresh = createDefaultSpriteState(16);
        save(fresh);
        return fresh;
    }

    function reset(size = 16) {
        const fresh = createDefaultSpriteState(size);
        return save(fresh);
    }

    return {
        storageKey: SPRITE_STORAGE_KEY,
        load,
        save,
        reset,
    };
}
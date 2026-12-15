export const VALID_COMMANDS = new Set(["M", "L", "Q", "C", "S", "Z"]);

export function roundCoord(value, precision = 2) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new TypeError(`Invalid coordinate value: ${String(value)}`);
    }
    const places = Math.max(0, Math.min(6, Math.floor(Number(precision) ?? 2)));
    const factor = 10 ** places;
    const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
    return Object.is(rounded, -0) ? 0 : rounded;
}

export function snapPoint(point, gridSize = 10, enabled = true) {
    if (!point || typeof point.x !== "number" || typeof point.y !== "number") {
        throw new TypeError("Point must contain numeric x and y properties.");
    }
    if (!enabled || !Number.isFinite(gridSize) || gridSize <= 0) {
        return { x: point.x, y: point.y };
    }
    return {
        x: Math.round(point.x / gridSize) * gridSize,
        y: Math.round(point.y / gridSize) * gridSize,
    };
}

function formatNum(value, precision) {
    const num = roundCoord(value, precision);
    return Number.isInteger(num) ? String(num) : String(num);
}

export function serializePathCommands(commands, options = {}) {
    if (!Array.isArray(commands) || commands.length === 0) {
        return "";
    }

    const precision = options.precision ?? 2;
    const minify = Boolean(options.minify);
    const tokens = [];

    for (let i = 0; i < commands.length; i += 1) {
        const cmd = commands[i];
        if (!cmd || !VALID_COMMANDS.has(cmd.type)) {
            throw new Error(`Unsupported SVG path command "${String(cmd?.type)}" at index ${i}.`);
        }

        switch (cmd.type) {
            case "M":
            case "L": {
                const x = formatNum(cmd.x, precision);
                const y = formatNum(cmd.y, precision);
                tokens.push(minify ? `${cmd.type}${x} ${y}` : `${cmd.type} ${x} ${y}`);
                break;
            }
            case "Q": {
                const cx = formatNum(cmd.cx, precision);
                const cy = formatNum(cmd.cy, precision);
                const x = formatNum(cmd.x, precision);
                const y = formatNum(cmd.y, precision);
                tokens.push(
                    minify
                        ? `Q${cx} ${cy} ${x} ${y}`
                        : `Q ${cx} ${cy}, ${x} ${y}`
                );
                break;
            }
            case "C": {
                const c1x = formatNum(cmd.c1x, precision);
                const c1y = formatNum(cmd.c1y, precision);
                const c2x = formatNum(cmd.c2x, precision);
                const c2y = formatNum(cmd.c2y, precision);
                const x = formatNum(cmd.x, precision);
                const y = formatNum(cmd.y, precision);
                tokens.push(
                    minify
                        ? `C${c1x} ${c1y} ${c2x} ${c2y} ${x} ${y}`
                        : `C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x} ${y}`
                );
                break;
            }
            case "S": {
                const c2x = formatNum(cmd.c2x, precision);
                const c2y = formatNum(cmd.c2y, precision);
                const x = formatNum(cmd.x, precision);
                const y = formatNum(cmd.y, precision);
                tokens.push(
                    minify
                        ? `S${c2x} ${c2y} ${x} ${y}`
                        : `S ${c2x} ${c2y}, ${x} ${y}`
                );
                break;
            }
            case "Z": {
                tokens.push("Z");
                break;
            }
            default:
                break;
        }
    }

    return minify ? tokens.join("") : tokens.join(" ");
}

export function getReflectedControlPoint(commands, index) {
    const current = commands[index];
    if (!current || current.type !== "S") {
        return null;
    }

    const prev = index > 0 ? commands[index - 1] : null;
    if (!prev || typeof prev.x !== "number" || typeof prev.y !== "number") {
        return { x: current.x, y: current.y };
    }

    if (prev.type === "C" || prev.type === "S") {
        return {
            x: 2 * prev.x - prev.c2x,
            y: 2 * prev.y - prev.c2y,
        };
    }

    return { x: prev.x, y: prev.y };
}

export function computeAutoViewBox(commands, options = {}) {
    const padding = Math.max(0, Number(options.padding ?? 20));
    const precision = options.precision ?? 2;
    const defaultWidth = Number(options.defaultWidth ?? 400);
    const defaultHeight = Number(options.defaultHeight ?? 300);

    if (!Array.isArray(commands) || commands.length === 0) {
        return {
            minX: 0,
            minY: 0,
            width: defaultWidth,
            height: defaultHeight,
            viewBox: `0 0 ${defaultWidth} ${defaultHeight}`,
        };
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    function includeCoord(x, y) {
        if (typeof x === "number" && Number.isFinite(x)) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
        }
        if (typeof y === "number" && Number.isFinite(y)) {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
        }
    }

    for (let i = 0; i < commands.length; i += 1) {
        const cmd = commands[i];
        if (!cmd) continue;

        if (cmd.type === "M" || cmd.type === "L") {
            includeCoord(cmd.x, cmd.y);
        } else if (cmd.type === "Q") {
            includeCoord(cmd.cx, cmd.cy);
            includeCoord(cmd.x, cmd.y);
        } else if (cmd.type === "C") {
            includeCoord(cmd.c1x, cmd.c1y);
            includeCoord(cmd.c2x, cmd.c2y);
            includeCoord(cmd.x, cmd.y);
        } else if (cmd.type === "S") {
            const reflected = getReflectedControlPoint(commands, i);
            if (reflected) includeCoord(reflected.x, reflected.y);
            includeCoord(cmd.c2x, cmd.c2y);
            includeCoord(cmd.x, cmd.y);
        }
    }

    if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
        return {
            minX: 0,
            minY: 0,
            width: defaultWidth,
            height: defaultHeight,
            viewBox: `0 0 ${defaultWidth} ${defaultHeight}`,
        };
    }

    const vx = roundCoord(minX - padding, precision);
    const vy = roundCoord(minY - padding, precision);
    const vw = Math.max(1, roundCoord(maxX - minX + padding * 2, precision));
    const vh = Math.max(1, roundCoord(maxY - minY + padding * 2, precision));

    return {
        minX: vx,
        minY: vy,
        width: vw,
        height: vh,
        viewBox: `${vx} ${vy} ${vw} ${vh}`,
    };
}

export function buildSvgMarkup(commands, options = {}) {
    const precision = options.precision ?? 2;
    const minify = Boolean(options.minify);
    const stroke = options.stroke || "#38bdf8";
    const fill = options.fill || "none";
    const strokeWidth = options.strokeWidth ?? 3;
    const padding = options.padding ?? 20;

    const d = serializePathCommands(commands, { precision, minify });
    const box = computeAutoViewBox(commands, { padding, precision });

    if (minify) {
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.viewBox}"><path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    }

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.viewBox}">`,
        `  <path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" />`,
        `</svg>`,
    ].join("\n");
}

export function createDefaultCommands() {
    return [
        { type: "M", x: 80, y: 240 },
        { type: "C", c1x: 80, c1y: 100, c2x: 220, c2y: 100, x: 240, y: 220 },
        { type: "S", c2x: 380, c2y: 320, x: 400, y: 180 },
        { type: "Q", cx: 450, cy: 90, x: 520, y: 220 },
        { type: "L", x: 520, y: 310 },
        { type: "Z" },
    ];
}
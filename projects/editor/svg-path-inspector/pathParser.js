const COMMAND_ARITY = Object.freeze({
    M: 2,
    L: 2,
    H: 1,
    V: 1,
    C: 6,
    S: 4,
    Q: 4,
    T: 2,
    A: 7,
    Z: 0,
});

const TOKEN_REGEX = /([a-zA-Z])|([+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?)/g;

export const PRESET_PATHS = Object.freeze({
    heart: {
        name: "Heart Curve (Cubic Bezier)",
        d: "M 120 210 C 40 150, 20 90, 60 55 C 90 30, 115 55, 120 75 C 125 55, 150 30, 180 55 C 220 90, 200 150, 120 210 Z",
    },
    wave: {
        name: "Relative Wave (Mixed Case)",
        d: "M 20 120 q 40 -80 80 0 t 80 0 l 30 -30 h 30 v 60 l -60 0 z",
    },
    badge: {
        name: "Geometric Shield (Absolute + H/V)",
        d: "M 60 30 H 180 V 120 L 120 210 L 60 120 Z",
    },
});

export function tokenizePath(pathData) {
    if (typeof pathData !== "string") {
        throw new TypeError("SVG path data must be a string.");
    }

    const tokens = [];
    let match;
    TOKEN_REGEX.lastIndex = 0;

    while ((match = TOKEN_REGEX.exec(pathData)) !== null) {
        if (match[1]) {
            tokens.push({ type: "command", value: match[1] });
        } else if (match[2]) {
            const num = Number(match[2]);
            if (!Number.isFinite(num)) {
                throw new SyntaxError(`Invalid numeric token "${match[2]}" in SVG path.`);
            }
            tokens.push({ type: "number", value: num });
        }
    }

    return tokens;
}

export function parsePathCommands(pathData) {
    const tokens = tokenizePath(pathData);
    const commands = [];
    let i = 0;
    let activeCmd = null;

    while (i < tokens.length) {
        const tok = tokens[i];
        if (tok.type === "command") {
            const upper = tok.value.toUpperCase();
            if (!Object.prototype.hasOwnProperty.call(COMMAND_ARITY, upper)) {
                throw new SyntaxError(`Unsupported SVG path command "${tok.value}".`);
            }
            activeCmd = tok.value;
            i += 1;

            if (upper === "Z") {
                commands.push({ code: activeCmd, values: [] });
                activeCmd = null;
                continue;
            }
        } else if (activeCmd === null) {
            throw new SyntaxError(
                `Unexpected number "${tok.value}" before any SVG path command.`
            );
        }

        const upper = activeCmd.toUpperCase();
        const arity = COMMAND_ARITY[upper];
        if (i + arity > tokens.length) {
            throw new SyntaxError(
                `Command "${activeCmd}" expects ${arity} numeric parameter(s), but input ended early.`
            );
        }

        const values = [];
        for (let k = 0; k < arity; k += 1) {
            const arg = tokens[i + k];
            if (!arg || arg.type !== "number") {
                throw new SyntaxError(
                    `Command "${activeCmd}" expected a number at parameter ${k + 1}.`
                );
            }
            values.push(arg.value);
        }

        commands.push({ code: activeCmd, values });
        i += arity;

        if (activeCmd === "M") activeCmd = "L";
        else if (activeCmd === "m") activeCmd = "l";
    }

    return commands;
}

export function normalizeToAbsolute(commands) {
    const absCommands = [];
    let currX = 0;
    let currY = 0;
    let startX = 0;
    let startY = 0;
    let lastControlX = null;
    let lastControlY = null;
    let prevCode = "";

    for (const cmd of commands) {
        const code = cmd.code;
        const upper = code.toUpperCase();
        const isRel = code !== upper;
        const v = cmd.values;

        if (upper === "M") {
            const x = isRel ? currX + v[0] : v[0];
            const y = isRel ? currY + v[1] : v[1];
            absCommands.push({ code: "M", values: [x, y] });
            currX = x;
            currY = y;
            startX = x;
            startY = y;
            lastControlX = null;
            lastControlY = null;
        } else if (upper === "L") {
            const x = isRel ? currX + v[0] : v[0];
            const y = isRel ? currY + v[1] : v[1];
            absCommands.push({ code: "L", values: [x, y] });
            currX = x;
            currY = y;
            lastControlX = null;
            lastControlY = null;
        } else if (upper === "H") {
            const x = isRel ? currX + v[0] : v[0];
            absCommands.push({ code: "L", values: [x, currY] });
            currX = x;
            lastControlX = null;
            lastControlY = null;
        } else if (upper === "V") {
            const y = isRel ? currY + v[0] : v[0];
            absCommands.push({ code: "L", values: [currX, y] });
            currY = y;
            lastControlX = null;
            lastControlY = null;
        } else if (upper === "C") {
            const x1 = isRel ? currX + v[0] : v[0];
            const y1 = isRel ? currY + v[1] : v[1];
            const x2 = isRel ? currX + v[2] : v[2];
            const y2 = isRel ? currY + v[3] : v[3];
            const x = isRel ? currX + v[4] : v[4];
            const y = isRel ? currY + v[5] : v[5];
            absCommands.push({ code: "C", values: [x1, y1, x2, y2, x, y] });
            lastControlX = x2;
            lastControlY = y2;
            currX = x;
            currY = y;
        } else if (upper === "S") {
            const x1 =
                prevCode === "C" || prevCode === "S"
                    ? 2 * currX - lastControlX
                    : currX;
            const y1 =
                prevCode === "C" || prevCode === "S"
                    ? 2 * currY - lastControlY
                    : currY;
            const x2 = isRel ? currX + v[0] : v[0];
            const y2 = isRel ? currY + v[1] : v[1];
            const x = isRel ? currX + v[2] : v[2];
            const y = isRel ? currY + v[3] : v[3];
            absCommands.push({ code: "C", values: [x1, y1, x2, y2, x, y] });
            lastControlX = x2;
            lastControlY = y2;
            currX = x;
            currY = y;
        } else if (upper === "Q") {
            const x1 = isRel ? currX + v[0] : v[0];
            const y1 = isRel ? currY + v[1] : v[1];
            const x = isRel ? currX + v[2] : v[2];
            const y = isRel ? currY + v[3] : v[3];
            absCommands.push({ code: "Q", values: [x1, y1, x, y] });
            lastControlX = x1;
            lastControlY = y1;
            currX = x;
            currY = y;
        } else if (upper === "T") {
            const x1 =
                prevCode === "Q" || prevCode === "T"
                    ? 2 * currX - lastControlX
                    : currX;
            const y1 =
                prevCode === "Q" || prevCode === "T"
                    ? 2 * currY - lastControlY
                    : currY;
            const x = isRel ? currX + v[0] : v[0];
            const y = isRel ? currY + v[1] : v[1];
            absCommands.push({ code: "Q", values: [x1, y1, x, y] });
            lastControlX = x1;
            lastControlY = y1;
            currX = x;
            currY = y;
        } else if (upper === "A") {
            const rx = v[0];
            const ry = v[1];
            const xRot = v[2];
            const largeArc = v[3] ? 1 : 0;
            const sweep = v[4] ? 1 : 0;
            const x = isRel ? currX + v[5] : v[5];
            const y = isRel ? currY + v[6] : v[6];
            absCommands.push({
                code: "A",
                values: [rx, ry, xRot, largeArc, sweep, x, y],
            });
            currX = x;
            currY = y;
            lastControlX = null;
            lastControlY = null;
        } else if (upper === "Z") {
            absCommands.push({ code: "Z", values: [] });
            currX = startX;
            currY = startY;
            lastControlX = null;
            lastControlY = null;
        }

        prevCode = upper;
    }

    return absCommands;
}

export function roundNumber(num, precision = 2) {
    const factor = 10 ** Math.max(0, Math.min(6, Math.floor(Number(precision))));
    const rounded = Math.round(num * factor) / factor;
    return Object.is(rounded, -0) ? 0 : rounded;
}

export function serializeCommands(commands, options = {}) {
    const precision = Math.max(0, Math.min(6, Math.floor(Number(options.precision ?? 2))));
    const compact = Boolean(options.compact);

    return commands
        .map((cmd) => {
            if (cmd.values.length === 0) return cmd.code;
            const formattedVals = cmd.values.map((val) => {
                const r = roundNumber(val, precision);
                return String(r);
            });
            if (compact) {
                return `${cmd.code}${formattedVals.join(" ")}`;
            }
            return `${cmd.code} ${formattedVals.join(" ")}`;
        })
        .join(compact ? "" : " ");
}

function evalCubicBezier(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    return (
        mt * mt * mt * p0 +
        3 * mt * mt * t * p1 +
        3 * mt * t * t * p2 +
        t * t * t * p3
    );
}

function evalQuadBezier(p0, p1, p2, t) {
    const mt = 1 - t;
    return mt * mt * p0 + 2 * mt * t * p1 + t * t * p2;
}

export function computePathBoundingBox(absCommands, samplesPerCurve = 24) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    const include = (x, y) => {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
    };

    let currX = 0;
    let currY = 0;
    let startX = 0;
    let startY = 0;

    for (const cmd of absCommands) {
        const v = cmd.values;
        if (cmd.code === "M") {
            currX = v[0];
            currY = v[1];
            startX = currX;
            startY = currY;
            include(currX, currY);
        } else if (cmd.code === "L") {
            include(currX, currY);
            currX = v[0];
            currY = v[1];
            include(currX, currY);
        } else if (cmd.code === "C") {
            for (let s = 0; s <= samplesPerCurve; s += 1) {
                const t = s / samplesPerCurve;
                include(
                    evalCubicBezier(currX, v[0], v[2], v[4], t),
                    evalCubicBezier(currY, v[1], v[3], v[5], t)
                );
            }
            currX = v[4];
            currY = v[5];
        } else if (cmd.code === "Q") {
            for (let s = 0; s <= samplesPerCurve; s += 1) {
                const t = s / samplesPerCurve;
                include(
                    evalQuadBezier(currX, v[0], v[2], t),
                    evalQuadBezier(currY, v[1], v[3], t)
                );
            }
            currX = v[2];
            currY = v[3];
        } else if (cmd.code === "A") {
            include(currX, currY);
            currX = v[5];
            currY = v[6];
            include(currX, currY);
        } else if (cmd.code === "Z") {
            currX = startX;
            currY = startY;
        }
    }

    if (!Number.isFinite(minX)) {
        return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    }

    return {
        minX,
        minY,
        maxX,
        maxY,
        width: maxX - minX,
        height: maxY - minY,
    };
}

export function extractControlHandles(absCommands) {
    const anchors = [];
    const handles = [];
    let currX = 0;
    let currY = 0;
    let startX = 0;
    let startY = 0;

    for (const cmd of absCommands) {
        const v = cmd.values;
        if (cmd.code === "M") {
            currX = v[0];
            currY = v[1];
            startX = currX;
            startY = currY;
            anchors.push({ x: currX, y: currY, type: "M" });
        } else if (cmd.code === "L") {
            currX = v[0];
            currY = v[1];
            anchors.push({ x: currX, y: currY, type: "L" });
        } else if (cmd.code === "C") {
            handles.push({ fromX: currX, fromY: currY, toX: v[0], toY: v[1] });
            handles.push({ fromX: v[4], fromY: v[5], toX: v[2], toY: v[3] });
            currX = v[4];
            currY = v[5];
            anchors.push({ x: currX, y: currY, type: "C" });
        } else if (cmd.code === "Q") {
            handles.push({ fromX: currX, fromY: currY, toX: v[0], toY: v[1] });
            handles.push({ fromX: v[2], fromY: v[3], toX: v[0], toY: v[1] });
            currX = v[2];
            currY = v[3];
            anchors.push({ x: currX, y: currY, type: "Q" });
        } else if (cmd.code === "A") {
            currX = v[5];
            currY = v[6];
            anchors.push({ x: currX, y: currY, type: "A" });
        } else if (cmd.code === "Z") {
            currX = startX;
            currY = startY;
        }
    }

    return { anchors, handles };
}
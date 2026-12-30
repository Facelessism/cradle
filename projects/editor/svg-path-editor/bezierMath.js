export function lerp(a, b, t) {
    return a + (b - a) * t;
}

export function lerpPoint(p0, p1, t) {
    return {
        x: lerp(p0.x, p1.x, t),
        y: lerp(p0.y, p1.y, t),
    };
}

export function evaluateCubic(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const uu = u * u;
    const uuu = uu * u;
    const tt = t * t;
    const ttt = tt * t;

    return {
        x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
        y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    };
}

export function splitCubic(p0, p1, p2, p3, t = 0.5) {
    const q0 = lerpPoint(p0, p1, t);
    const q1 = lerpPoint(p1, p2, t);
    const q2 = lerpPoint(p2, p3, t);

    const r0 = lerpPoint(q0, q1, t);
    const r1 = lerpPoint(q1, q2, t);

    const mid = lerpPoint(r0, r1, t);

    return {
        left: [p0, q0, r0, mid],
        right: [mid, r1, q2, p3],
    };
}

export function estimateCubicLength(p0, p1, p2, p3, steps = 32) {
    let length = 0;
    let prev = p0;
    for (let i = 1; i <= steps; i += 1) {
        const curr = evaluateCubic(p0, p1, p2, p3, i / steps);
        length += Math.hypot(curr.x - prev.x, curr.y - prev.y);
        prev = curr;
    }
    return length;
}

export function computeCubicBounds(p0, p1, p2, p3, steps = 40) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (let i = 0; i <= steps; i += 1) {
        const pt = evaluateCubic(p0, p1, p2, p3, i / steps);
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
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

export function roundCoord(value, decimals = 1) {
    const factor = 10 ** Math.max(0, Math.min(4, Math.floor(Number(decimals))));
    const rounded = Math.round(value * factor) / factor;
    return Object.is(rounded, -0) ? 0 : rounded;
}

export function nodesToPathD(nodes, closed = false, decimals = 1) {
    if (!Array.isArray(nodes) || nodes.length === 0) return "";
    const fmt = (n) => String(roundCoord(n, decimals));
    const parts = [`M ${fmt(nodes[0].x)} ${fmt(nodes[0].y)}`];

    for (let i = 1; i < nodes.length; i += 1) {
        const prev = nodes[i - 1];
        const curr = nodes[i];
        parts.push(
            `C ${fmt(prev.out.x)} ${fmt(prev.out.y)}, ${fmt(curr.in.x)} ${fmt(curr.in.y)}, ${fmt(curr.x)} ${fmt(curr.y)}`
        );
    }

    if (closed && nodes.length > 1) {
        const last = nodes[nodes.length - 1];
        const first = nodes[0];
        parts.push(
            `C ${fmt(last.out.x)} ${fmt(last.out.y)}, ${fmt(first.in.x)} ${fmt(first.in.y)}, ${fmt(first.x)} ${fmt(first.y)} Z`
        );
    }

    return parts.join(" ");
}

export function createPresetNodes(name = "wave") {
    if (name === "blob") {
        return [
            { x: 240, y: 70, in: { x: 165, y: 70 }, out: { x: 315, y: 70 } },
            { x: 370, y: 180, in: { x: 370, y: 105 }, out: { x: 370, y: 255 } },
            { x: 240, y: 290, in: { x: 315, y: 290 }, out: { x: 165, y: 290 } },
            { x: 110, y: 180, in: { x: 110, y: 255 }, out: { x: 110, y: 105 } },
        ];
    }
    return [
        { x: 60, y: 200, in: { x: 20, y: 200 }, out: { x: 120, y: 70 } },
        { x: 240, y: 180, in: { x: 180, y: 290 }, out: { x: 300, y: 70 } },
        { x: 420, y: 170, in: { x: 360, y: 290 }, out: { x: 460, y: 170 } },
    ];
}
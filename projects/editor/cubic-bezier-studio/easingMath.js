export const PRESET_CURVES = Object.freeze({
    linear: {
        name: "Linear",
        p1x: 0,
        p1y: 0,
        p2x: 1,
        p2y: 1,
    },
    ease: {
        name: "CSS Ease",
        p1x: 0.25,
        p1y: 0.1,
        p2x: 0.25,
        p2y: 1,
    },
    easeIn: {
        name: "Ease In",
        p1x: 0.42,
        p1y: 0,
        p2x: 1,
        p2y: 1,
    },
    easeOut: {
        name: "Ease Out",
        p1x: 0,
        p1y: 0,
        p2x: 0.58,
        p2y: 1,
    },
    easeInOut: {
        name: "Ease In-Out",
        p1x: 0.42,
        p1y: 0,
        p2x: 0.58,
        p2y: 1,
    },
    snappy: {
        name: "Snappy UI",
        p1x: 0.2,
        p1y: 0.85,
        p2x: 0.3,
        p2y: 1,
    },
    overshoot: {
        name: "Overshoot Bounce",
        p1x: 0.34,
        p1y: 1.56,
        p2x: 0.64,
        p2y: 1,
    },
    anticipate: {
        name: "Anticipate Pull",
        p1x: 0.68,
        p1y: -0.55,
        p2x: 0.27,
        p2y: 1.55,
    },
});

export function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number(value)));
}

export function normalizeControlPoints(p1x, p1y, p2x, p2y) {
    return {
        p1x: clamp(p1x, 0, 1),
        p1y: clamp(p1y, -0.8, 1.8),
        p2x: clamp(p2x, 0, 1),
        p2y: clamp(p2y, -0.8, 1.8),
    };
}

export function sampleCubicAxis(t, p1, p2) {
    const u = 1 - t;
    return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
}

export function sampleCubicDerivative(t, p1, p2) {
    const u = 1 - t;
    return 3 * u * u * p1 + 6 * u * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

export function evaluateBezierPoint(t, p1x, p1y, p2x, p2y) {
    const clampedT = clamp(t, 0, 1);
    return {
        t: clampedT,
        x: sampleCubicAxis(clampedT, p1x, p2x),
        y: sampleCubicAxis(clampedT, p1y, p2y),
    };
}

export function solveTForX(xTarget, p1x, p2x, epsilon = 1e-6, maxIterations = 8) {
    const x = clamp(xTarget, 0, 1);
    if (x === 0) return 0;
    if (x === 1) return 1;
    if (p1x === p2x && p1x === 0.5) {
        return x;
    }

    let t = x;
    for (let i = 0; i < maxIterations; i += 1) {
        const xErr = sampleCubicAxis(t, p1x, p2x) - x;
        if (Math.abs(xErr) < epsilon) {
            return clamp(t, 0, 1);
        }
        const dx = sampleCubicDerivative(t, p1x, p2x);
        if (Math.abs(dx) < 1e-6) {
            break;
        }
        t -= xErr / dx;
    }

    let lo = 0;
    let hi = 1;
    t = x;
    while (lo <= hi) {
        const xVal = sampleCubicAxis(t, p1x, p2x);
        if (Math.abs(xVal - x) < epsilon) {
            return t;
        }
        if (x > xVal) {
            lo = t;
        } else {
            hi = t;
        }
        t = (lo + hi) * 0.5;
        if (hi - lo < epsilon) {
            break;
        }
    }

    return clamp(t, 0, 1);
}

export function evaluateEasing(x, p1x, p1y, p2x, p2y) {
    const clampedX = clamp(x, 0, 1);
    if (clampedX === 0) return 0;
    if (clampedX === 1) return 1;
    const t = solveTForX(clampedX, p1x, p2x);
    return sampleCubicAxis(t, p1y, p2y);
}

export function formatCssBezier(p1x, p1y, p2x, p2y, decimals = 2) {
    const f = (n) => {
        const rounded = Number(n.toFixed(decimals));
        return Object.is(rounded, -0) ? "0" : String(rounded);
    };
    return `cubic-bezier(${f(p1x)}, ${f(p1y)}, ${f(p2x)}, ${f(p2y)})`;
}

export function buildCurveSamples(p1x, p1y, p2x, p2y, steps = 60) {
    const count = Math.max(10, Math.floor(Number(steps)));
    const points = [];
    for (let i = 0; i <= count; i += 1) {
        const x = i / count;
        const y = evaluateEasing(x, p1x, p1y, p2x, p2y);
        points.push({ x, y });
    }
    return points;
}

export function buildExportSnippets(p1x, p1y, p2x, p2y, durationMs = 700) {
    const fn = formatCssBezier(p1x, p1y, p2x, p2y, 2);
    const dur = Math.max(100, Math.round(Number(durationMs) || 700));
    const css = [
        `.animated-element {`,
        `  transition: transform ${dur}ms ${fn};`,
        `}`,
    ].join("\n");

    const js = [
        `element.animate(`,
        `  [{ transform: "translateX(0px)" }, { transform: "translateX(240px)" }],`,
        `  { duration: ${dur}, easing: "${fn}", fill: "forwards" }`,
        `);`,
    ].join("\n");

    return { fn, css, js };
}
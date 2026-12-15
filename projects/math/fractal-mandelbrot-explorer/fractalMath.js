export const PALETTES = Object.freeze({
    oceanic: [
        [5, 7, 13],
        [12, 42, 92],
        [2, 132, 199],
        [56, 189, 248],
        [186, 230, 253],
        [248, 250, 252],
    ],
    inferno: [
        [8, 4, 16],
        [87, 16, 110],
        [188, 55, 84],
        [249, 142, 9],
        [252, 255, 164],
    ],
    emerald: [
        [4, 15, 13],
        [6, 78, 59],
        [16, 185, 129],
        [110, 231, 183],
        [236, 253, 245],
    ],
    monochrome: [
        [0, 0, 0],
        [64, 64, 64],
        [148, 163, 184],
        [248, 250, 252],
    ],
});

export function pixelToComplex(px, py, width, height, viewport) {
    if (width <= 0 || height <= 0) {
        throw new RangeError("Canvas dimensions must be positive.");
    }
    if (!viewport || typeof viewport.zoom !== "number" || viewport.zoom <= 0) {
        throw new RangeError("Viewport zoom must be a positive number.");
    }

    const aspect = width / height;
    const spanY = 3.0 / viewport.zoom;
    const spanX = spanY * aspect;

    const minRe = viewport.centerRe - spanX / 2;
    const maxIm = viewport.centerIm + spanY / 2;

    const re = minRe + ((px + 0.5) / width) * spanX;
    const im = maxIm - ((py + 0.5) / height) * spanY;

    return { re, im };
}

export function computeEscapeTime(cRe, cIm, maxIterations, options = {}) {
    const isJulia = options.mode === "julia";
    let zRe = isJulia ? cRe : 0;
    let zIm = isJulia ? cIm : 0;
    const kRe = isJulia ? Number(options.juliaRe ?? -0.7269) : cRe;
    const kIm = isJulia ? Number(options.juliaIm ?? 0.1889) : cIm;

    if (!isJulia) {
        const q = (kRe - 0.25) * (kRe - 0.25) + kIm * kIm;
        if (q * (q + (kRe - 0.25)) <= 0.25 * kIm * kIm) {
            return {
                escaped: false,
                iterations: maxIterations,
                smooth: maxIterations,
            };
        }
        if ((kRe + 1) * (kRe + 1) + kIm * kIm <= 0.0625) {
            return {
                escaped: false,
                iterations: maxIterations,
                smooth: maxIterations,
            };
        }
    }

    const escapeRadiusSq = 256.0;
    let zReSq = zRe * zRe;
    let zImSq = zIm * zIm;
    let iter = 0;

    while (zReSq + zImSq <= escapeRadiusSq && iter < maxIterations) {
        zIm = 2 * zRe * zIm + kIm;
        zRe = zReSq - zImSq + kRe;
        zReSq = zRe * zRe;
        zImSq = zIm * zIm;
        iter += 1;
    }

    if (iter >= maxIterations) {
        return {
            escaped: false,
            iterations: maxIterations,
            smooth: maxIterations,
        };
    }

    const magSq = zReSq + zImSq;
    const logZn = Math.log(magSq) / 2;
    const nu = Math.log(Math.max(logZn / Math.LN2, 1e-12)) / Math.LN2;
    const smooth = Math.max(0, iter + 1 - nu);

    return {
        escaped: true,
        iterations: iter,
        smooth,
    };
}

export function samplePaletteColor(escaped, smoothValue, paletteName = "oceanic") {
    if (!escaped) {
        return [4, 6, 12];
    }

    const stops = PALETTES[paletteName] || PALETTES.oceanic;
    const scaled = (smoothValue * 0.06) % 1;
    const position = (scaled < 0 ? scaled + 1 : scaled) * (stops.length - 1);
    const idx0 = Math.floor(position);
    const idx1 = Math.min(stops.length - 1, idx0 + 1);
    const frac = position - idx0;

    const c0 = stops[idx0];
    const c1 = stops[idx1];

    return [
        Math.round(c0[0] + (c1[0] - c0[0]) * frac),
        Math.round(c0[1] + (c1[1] - c0[1]) * frac),
        Math.round(c0[2] + (c1[2] - c0[2]) * frac),
    ];
}

export function renderScanlineBand(params) {
    const {
        width,
        height,
        startY,
        endY,
        viewport,
        maxIterations,
        mode = "mandelbrot",
        juliaRe = -0.7269,
        juliaIm = 0.1889,
        palette = "oceanic",
    } = params;

    const rowCount = Math.max(0, endY - startY);
    const rgba = new Uint8ClampedArray(width * rowCount * 4);
    let offset = 0;

    for (let py = startY; py < endY; py += 1) {
        for (let px = 0; px < width; px += 1) {
            const { re, im } = pixelToComplex(px, py, width, height, viewport);
            const escape = computeEscapeTime(re, im, maxIterations, {
                mode,
                juliaRe,
                juliaIm,
            });
            const [r, g, b] = samplePaletteColor(escape.escaped, escape.smooth, palette);
            rgba[offset] = r;
            rgba[offset + 1] = g;
            rgba[offset + 2] = b;
            rgba[offset + 3] = 255;
            offset += 4;
        }
    }

    return rgba;
}
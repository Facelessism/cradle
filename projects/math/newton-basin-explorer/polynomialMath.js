export const ROOT_COLORS = Object.freeze([
    [56, 189, 248],
    [244, 63, 94],
    [16, 185, 129],
    [245, 158, 11],
    [168, 85, 247],
    [20, 184, 166],
    [251, 113, 133],
    [250, 204, 21],
]);

export const PRESET_POLYNOMIALS = Object.freeze({
    cubicUnity: {
        name: "z³ - 1 = 0 (3rd Roots of Unity)",
        coeffs: [-1, 0, 0, 1],
        viewport: { centerRe: 0, centerIm: 0, zoom: 1 },
    },
    quarticUnity: {
        name: "z⁴ - 1 = 0 (4th Roots of Unity)",
        coeffs: [-1, 0, 0, 0, 1],
        viewport: { centerRe: 0, centerIm: 0, zoom: 1 },
    },
    quinticUnity: {
        name: "z⁵ - 1 = 0 (5th Roots of Unity)",
        coeffs: [-1, 0, 0, 0, 0, 1],
        viewport: { centerRe: 0, centerIm: 0, zoom: 1 },
    },
    wilkinsonCubic: {
        name: "z³ - 2z + 2 = 0 (Periodic Cycle Basin)",
        coeffs: [2, -2, 0, 1],
        viewport: { centerRe: 0, centerIm: 0, zoom: 1 },
    },
    sexticSymmetric: {
        name: "z⁶ + z³ - 1 = 0 (Double Ring)",
        coeffs: [-1, 0, 0, 1, 0, 0, 1],
        viewport: { centerRe: 0, centerIm: 0, zoom: 1 },
    },
});

export function normalizeCoefficients(rawCoeffs) {
    if (!Array.isArray(rawCoeffs) || rawCoeffs.length < 2) {
        throw new RangeError("Polynomial requires at least 2 coefficients (degree >= 1).");
    }

    const normalized = rawCoeffs.map((entry, idx) => {
        if (typeof entry === "number") {
            if (!Number.isFinite(entry)) {
                throw new TypeError(`Invalid numeric coefficient at degree ${idx}.`);
            }
            return { re: entry, im: 0 };
        }
        if (
            entry &&
            typeof entry === "object" &&
            typeof entry.re === "number" &&
            typeof entry.im === "number" &&
            Number.isFinite(entry.re) &&
            Number.isFinite(entry.im)
        ) {
            return { re: entry.re, im: entry.im };
        }
        throw new TypeError(`Invalid complex coefficient at degree ${idx}.`);
    });

    while (
        normalized.length > 2 &&
        Math.hypot(
            normalized[normalized.length - 1].re,
            normalized[normalized.length - 1].im
        ) < 1e-14
    ) {
        normalized.pop();
    }

    const leading = normalized[normalized.length - 1];
    if (Math.hypot(leading.re, leading.im) < 1e-14) {
        throw new RangeError("Leading coefficient of a non-constant polynomial cannot be zero.");
    }

    return normalized;
}

export function complexAdd(a, b) {
    return { re: a.re + b.re, im: a.im + b.im };
}

export function complexSub(a, b) {
    return { re: a.re - b.re, im: a.im - b.im };
}

export function complexMul(a, b) {
    return {
        re: a.re * b.re - a.im * b.im,
        im: a.re * b.im + a.im * b.re,
    };
}

export function complexDiv(a, b) {
    const denom = b.re * b.re + b.im * b.im;
    if (denom === 0) {
        return null;
    }
    return {
        re: (a.re * b.re + a.im * b.im) / denom,
        im: (a.im * b.re - a.re * b.im) / denom,
    };
}

export function complexAbsSq(z) {
    return z.re * z.re + z.im * z.im;
}

export function complexAbs(z) {
    return Math.hypot(z.re, z.im);
}

export function computeDerivativeCoeffs(coeffs) {
    const normalized = normalizeCoefficients(coeffs);
    if (normalized.length <= 1) {
        return [{ re: 0, im: 0 }];
    }
    const deriv = new Array(normalized.length - 1);
    for (let k = 1; k < normalized.length; k += 1) {
        deriv[k - 1] = {
            re: normalized[k].re * k,
            im: normalized[k].im * k,
        };
    }
    return deriv;
}

export function evaluatePolynomial(coeffs, z) {
    let accRe = 0;
    let accIm = 0;
    for (let k = coeffs.length - 1; k >= 0; k -= 1) {
        const nextRe = accRe * z.re - accIm * z.im + coeffs[k].re;
        const nextIm = accRe * z.im + accIm * z.re + coeffs[k].im;
        accRe = nextRe;
        accIm = nextIm;
    }
    return { re: accRe, im: accIm };
}

export function evaluatePolynomialAndDerivative(coeffs, derivCoeffs, z) {
    const value = evaluatePolynomial(coeffs, z);
    const derivative = evaluatePolynomial(derivCoeffs, z);
    return { value, derivative };
}

export function solveRootsDurandKerner(rawCoeffs, options = {}) {
    const coeffs = normalizeCoefficients(rawCoeffs);
    const degree = coeffs.length - 1;
    const maxIterations = Math.max(20, Math.floor(Number(options.maxIterations ?? 240)));
    const tolerance = Math.max(1e-14, Number(options.tolerance ?? 1e-10));

    const leading = coeffs[degree];
    const monic = coeffs.map((c) => complexDiv(c, leading));

    let boundRadius = 1;
    for (let k = 0; k < degree; k += 1) {
        const mag = complexAbs(monic[k]);
        if (1 + mag > boundRadius) {
            boundRadius = 1 + mag;
        }
    }

    const roots = Array.from({ length: degree }, (_, k) => {
        const angle = (2 * Math.PI * k) / degree + 0.137;
        const radius = Math.min(2.5, Math.max(0.65, boundRadius * 0.45));
        return {
            re: radius * Math.cos(angle),
            im: radius * Math.sin(angle),
        };
    });

    let iterationsUsed = 0;
    let converged = false;

    for (let iter = 0; iter < maxIterations; iter += 1) {
        iterationsUsed = iter + 1;
        let maxStep = 0;

        for (let i = 0; i < degree; i += 1) {
            const zi = roots[i];
            const pVal = evaluatePolynomial(monic, zi);

            let prod = { re: 1, im: 0 };
            for (let j = 0; j < degree; j += 1) {
                if (i === j) continue;
                const diff = complexSub(zi, roots[j]);
                prod = complexMul(prod, diff);
            }

            const delta = complexDiv(pVal, prod);
            if (!delta) continue;

            roots[i] = complexSub(zi, delta);
            const stepMag = complexAbs(delta);
            if (stepMag > maxStep) {
                maxStep = stepMag;
            }
        }

        if (maxStep <= tolerance) {
            converged = true;
            break;
        }
    }

    roots.sort((a, b) => {
        const angleA = Math.atan2(a.im, a.re);
        const angleB = Math.atan2(b.im, b.re);
        if (Math.abs(angleA - angleB) > 1e-4) {
            return angleA - angleB;
        }
        return complexAbs(a) - complexAbs(b);
    });

    return {
        degree,
        roots,
        converged,
        iterations: iterationsUsed,
    };
}

export function traceNewtonOrbit(rawCoeffs, z0, roots, options = {}) {
    const coeffs = normalizeCoefficients(rawCoeffs);
    const derivCoeffs = computeDerivativeCoeffs(coeffs);
    const maxIterations = Math.max(5, Math.floor(Number(options.maxIterations ?? 48)));
    const tolerance = Math.max(1e-12, Number(options.tolerance ?? 1e-6));
    const damping = options.damping ?? { re: 1, im: 0 };

    let z = { re: Number(z0.re), im: Number(z0.im) };
    const path = [{ re: z.re, im: z.im }];
    let matchedRootIndex = -1;
    let stationary = false;

    for (let iter = 0; iter < maxIterations; iter += 1) {
        const { value, derivative } = evaluatePolynomialAndDerivative(coeffs, derivCoeffs, z);
        const derivMagSq = complexAbsSq(derivative);
        if (derivMagSq < 1e-24) {
            stationary = true;
            break;
        }

        const ratio = complexDiv(value, derivative);
        if (!ratio) {
            stationary = true;
            break;
        }

        const step = complexMul(damping, ratio);
        z = complexSub(z, step);
        path.push({ re: z.re, im: z.im });

        for (let r = 0; r < roots.length; r += 1) {
            if (complexAbs(complexSub(z, roots[r])) <= tolerance) {
                matchedRootIndex = r;
                break;
            }
        }

        if (matchedRootIndex !== -1) {
            break;
        }
    }

    return {
        start: path[0],
        final: path[path.length - 1],
        path,
        iterations: path.length - 1,
        matchedRootIndex,
        stationary,
    };
}

export function pixelToComplex(px, py, width, height, viewport) {
    const aspect = width / height;
    const spanY = 3.2 / viewport.zoom;
    const spanX = spanY * aspect;
    const minRe = viewport.centerRe - spanX / 2;
    const maxIm = viewport.centerIm + spanY / 2;

    return {
        re: minRe + ((px + 0.5) / width) * spanX,
        im: maxIm - ((py + 0.5) / height) * spanY,
    };
}

export function renderNewtonBasinBuffer(params) {
    const {
        width,
        height,
        coeffs: rawCoeffs,
        roots,
        viewport,
        maxIterations = 40,
        tolerance = 1e-5,
        damping = { re: 1, im: 0 },
    } = params;

    const coeffs = normalizeCoefficients(rawCoeffs);
    const derivCoeffs = computeDerivativeCoeffs(coeffs);
    const tolSq = tolerance * tolerance;
    const rgba = new Uint8ClampedArray(width * height * 4);
    let offset = 0;

    for (let py = 0; py < height; py += 1) {
        for (let px = 0; px < width; px += 1) {
            let { re: zRe, im: zIm } = pixelToComplex(px, py, width, height, viewport);
            let rootIdx = -1;
            let iterUsed = maxIterations;

            for (let iter = 0; iter < maxIterations; iter += 1) {
                let pRe = 0;
                let pIm = 0;
                for (let k = coeffs.length - 1; k >= 0; k -= 1) {
                    const nr = pRe * zRe - pIm * zIm + coeffs[k].re;
                    const ni = pRe * zIm + pIm * zRe + coeffs[k].im;
                    pRe = nr;
                    pIm = ni;
                }

                let dRe = 0;
                let dIm = 0;
                for (let k = derivCoeffs.length - 1; k >= 0; k -= 1) {
                    const nr = dRe * zRe - dIm * zIm + derivCoeffs[k].re;
                    const ni = dRe * zIm + dIm * zRe + derivCoeffs[k].im;
                    dRe = nr;
                    dIm = ni;
                }

                const denom = dRe * dRe + dIm * dIm;
                if (denom < 1e-24) {
                    break;
                }

                const qRe = (pRe * dRe + pIm * dIm) / denom;
                const qIm = (pIm * dRe - pRe * dIm) / denom;

                const stepRe = damping.re * qRe - damping.im * qIm;
                const stepIm = damping.re * qIm + damping.im * qRe;

                zRe -= stepRe;
                zIm -= stepIm;

                for (let r = 0; r < roots.length; r += 1) {
                    const dr = zRe - roots[r].re;
                    const di = zIm - roots[r].im;
                    if (dr * dr + di * di <= tolSq) {
                        rootIdx = r;
                        iterUsed = iter + 1;
                        break;
                    }
                }

                if (rootIdx !== -1) {
                    break;
                }
            }

            if (rootIdx === -1) {
                rgba[offset] = 8;
                rgba[offset + 1] = 11;
                rgba[offset + 2] = 20;
                rgba[offset + 3] = 255;
            } else {
                const base = ROOT_COLORS[rootIdx % ROOT_COLORS.length];
                const brightness = Math.max(0.22, 1 - (iterUsed / maxIterations) * 0.72);
                rgba[offset] = Math.round(base[0] * brightness);
                rgba[offset + 1] = Math.round(base[1] * brightness);
                rgba[offset + 2] = Math.round(base[2] * brightness);
                rgba[offset + 3] = 255;
            }

            offset += 4;
        }
    }

    return rgba;
}
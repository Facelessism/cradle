const EPSILON = 1e-9;

function cleanZero(value) {
    return Math.abs(value) < EPSILON ? 0 : value;
}

export function createIdentity2x2() {
    return [
        [1, 0],
        [0, 1],
    ];
}

export function createIdentity3x3() {
    return [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
    ];
}

export function validateMatrix(matrix, expectedSize = null) {
    if (!Array.isArray(matrix) || matrix.length === 0) {
        throw new TypeError("Matrix must be a non-empty 2D array.");
    }
    const size = matrix.length;
    if (expectedSize !== null && size !== expectedSize) {
        throw new RangeError(`Expected a ${expectedSize}x${expectedSize} matrix, got ${size}x${size}.`);
    }
    for (let r = 0; r < size; r += 1) {
        if (!Array.isArray(matrix[r]) || matrix[r].length !== size) {
            throw new RangeError(`Matrix must be square (${size}x${size}).`);
        }
        for (let c = 0; c < size; c += 1) {
            if (typeof matrix[r][c] !== "number" || !Number.isFinite(matrix[r][c])) {
                throw new TypeError(`Invalid numeric entry at [${r}][${c}].`);
            }
        }
    }
    return size;
}

export function multiplyMatrices(a, b) {
    const size = validateMatrix(a);
    validateMatrix(b, size);

    const result = Array.from({ length: size }, () => Array(size).fill(0));
    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
            let sum = 0;
            for (let k = 0; k < size; k += 1) {
                sum += a[r][k] * b[k][c];
            }
            result[r][c] = cleanZero(sum);
        }
    }
    return result;
}

export function transformVector2D(matrix2x2, vec) {
    validateMatrix(matrix2x2, 2);
    return {
        x: cleanZero(matrix2x2[0][0] * vec.x + matrix2x2[0][1] * vec.y),
        y: cleanZero(matrix2x2[1][0] * vec.x + matrix2x2[1][1] * vec.y),
    };
}

export function transformVector3D(matrix3x3, vec) {
    validateMatrix(matrix3x3, 3);
    return {
        x: cleanZero(
            matrix3x3[0][0] * vec.x + matrix3x3[0][1] * vec.y + matrix3x3[0][2] * vec.z
        ),
        y: cleanZero(
            matrix3x3[1][0] * vec.x + matrix3x3[1][1] * vec.y + matrix3x3[1][2] * vec.z
        ),
        z: cleanZero(
            matrix3x3[2][0] * vec.x + matrix3x3[2][1] * vec.y + matrix3x3[2][2] * vec.z
        ),
    };
}

export function determinant2x2(m) {
    validateMatrix(m, 2);
    return cleanZero(m[0][0] * m[1][1] - m[0][1] * m[1][0]);
}

export function determinant3x3(m) {
    validateMatrix(m, 3);
    const [a, b, c] = m[0];
    const [d, e, f] = m[1];
    const [g, h, i] = m[2];
    return cleanZero(a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g));
}

export function determinant(m) {
    const size = validateMatrix(m);
    if (size === 2) return determinant2x2(m);
    if (size === 3) return determinant3x3(m);
    throw new RangeError("Determinant supports 2x2 and 3x3 matrices.");
}

export function inverse2x2(m) {
    const det = determinant2x2(m);
    if (Math.abs(det) < EPSILON) {
        return null;
    }
    const invDet = 1 / det;
    return [
        [cleanZero(m[1][1] * invDet), cleanZero(-m[0][1] * invDet)],
        [cleanZero(-m[1][0] * invDet), cleanZero(m[0][0] * invDet)],
    ];
}

export function inverse3x3(m) {
    const det = determinant3x3(m);
    if (Math.abs(det) < EPSILON) {
        return null;
    }
    const [a, b, c] = m[0];
    const [d, e, f] = m[1];
    const [g, h, i] = m[2];
    const invDet = 1 / det;

    return [
        [
            cleanZero((e * i - f * h) * invDet),
            cleanZero((c * h - b * i) * invDet),
            cleanZero((b * f - c * e) * invDet),
        ],
        [
            cleanZero((f * g - d * i) * invDet),
            cleanZero((a * i - c * g) * invDet),
            cleanZero((c * d - a * f) * invDet),
        ],
        [
            cleanZero((d * h - e * g) * invDet),
            cleanZero((b * g - a * h) * invDet),
            cleanZero((a * e - b * d) * invDet),
        ],
    ];
}

export function inverseMatrix(m) {
    const size = validateMatrix(m);
    if (size === 2) return inverse2x2(m);
    if (size === 3) return inverse3x3(m);
    throw new RangeError("Inverse supports 2x2 and 3x3 matrices.");
}

export function computeRank(m) {
    const size = validateMatrix(m);
    const a = m.map((row) => row.slice());
    let rank = 0;

    for (let col = 0; col < size && rank < size; col += 1) {
        let pivotRow = rank;
        for (let r = rank + 1; r < size; r += 1) {
            if (Math.abs(a[r][col]) > Math.abs(a[pivotRow][col])) {
                pivotRow = r;
            }
        }

        if (Math.abs(a[pivotRow][col]) < EPSILON) {
            continue;
        }

        const tmp = a[rank];
        a[rank] = a[pivotRow];
        a[pivotRow] = tmp;

        const pivotVal = a[rank][col];
        for (let c = col; c < size; c += 1) {
            a[rank][c] /= pivotVal;
        }

        for (let r = 0; r < size; r += 1) {
            if (r !== rank && Math.abs(a[r][col]) > EPSILON) {
                const factor = a[r][col];
                for (let c = col; c < size; c += 1) {
                    a[r][c] -= factor * a[rank][c];
                }
            }
        }

        rank += 1;
    }

    return rank;
}

function normalizeVec2(x, y) {
    const len = Math.hypot(x, y);
    if (len < EPSILON) return { x: 1, y: 0 };
    return { x: cleanZero(x / len), y: cleanZero(y / len) };
}

export function eigen2x2(m) {
    validateMatrix(m, 2);
    const [[a, b], [c, d]] = m;
    const trace = a + d;
    const det = determinant2x2(m);
    const discriminant = trace * trace - 4 * det;

    if (discriminant < -EPSILON) {
        const real = cleanZero(trace / 2);
        const imag = cleanZero(Math.sqrt(Math.abs(discriminant)) / 2);
        return {
            type: "complex",
            eigenvalues: [
                { real, imag },
                { real, imag: -imag },
            ],
            eigenvectors: [],
        };
    }

    const sqrtDisc = discriminant <= 0 ? 0 : Math.sqrt(discriminant);
    const l1 = cleanZero((trace + sqrtDisc) / 2);
    const l2 = cleanZero((trace - sqrtDisc) / 2);

    function solveEigenvector2D(lambda) {
        if (Math.abs(b) > EPSILON) {
            return normalizeVec2(b, lambda - a);
        }
        if (Math.abs(c) > EPSILON) {
            return normalizeVec2(lambda - d, c);
        }
        if (Math.abs(a - lambda) < EPSILON) {
            return { x: 1, y: 0 };
        }
        return { x: 0, y: 1 };
    }

    if (Math.abs(l1 - l2) < EPSILON) {
        if (Math.abs(b) < EPSILON && Math.abs(c) < EPSILON) {
            return {
                type: "repeated-diagonal",
                eigenvalues: [l1, l2],
                eigenvectors: [
                    { x: 1, y: 0 },
                    { x: 0, y: 1 },
                ],
            };
        }
        return {
            type: "defective",
            eigenvalues: [l1, l2],
            eigenvectors: [solveEigenvector2D(l1)],
        };
    }

    return {
        type: "real",
        eigenvalues: [l1, l2],
        eigenvectors: [solveEigenvector2D(l1), solveEigenvector2D(l2)],
    };
}

function solveNullVector3x3(m) {
    const [r0, r1, r2] = m;
    const crosses = [
        [
            r0[1] * r1[2] - r0[2] * r1[1],
            r0[2] * r1[0] - r0[0] * r1[2],
            r0[0] * r1[1] - r0[1] * r1[0],
        ],
        [
            r0[1] * r2[2] - r0[2] * r2[1],
            r0[2] * r2[0] - r0[0] * r2[2],
            r0[0] * r2[1] - r0[1] * r2[0],
        ],
        [
            r1[1] * r2[2] - r1[2] * r2[1],
            r1[2] * r2[0] - r1[0] * r2[2],
            r1[0] * r2[1] - r1[1] * r2[0],
        ],
    ];

    let best = null;
    let bestNorm = 0;
    for (const cand of crosses) {
        const norm = Math.hypot(cand[0], cand[1], cand[2]);
        if (norm > bestNorm) {
            bestNorm = norm;
            best = cand;
        }
    }

    if (best && bestNorm > EPSILON) {
        return {
            x: cleanZero(best[0] / bestNorm),
            y: cleanZero(best[1] / bestNorm),
            z: cleanZero(best[2] / bestNorm),
        };
    }

    for (const row of [r0, r1, r2]) {
        if (Math.hypot(row[0], row[1], row[2]) > EPSILON) {
            const orth =
                Math.abs(row[0]) <= Math.abs(row[1])
                    ? [0, -row[2], row[1]]
                    : [-row[2], 0, row[0]];
            const norm = Math.hypot(orth[0], orth[1], orth[2]);
            if (norm > EPSILON) {
                return {
                    x: cleanZero(orth[0] / norm),
                    y: cleanZero(orth[1] / norm),
                    z: cleanZero(orth[2] / norm),
                };
            }
        }
    }

    return { x: 1, y: 0, z: 0 };
}

export function eigen3x3(m) {
    validateMatrix(m, 3);
    const [[a, b, c], [d, e, f], [g, h, i]] = m;

    const trace = a + e + i;
    const minorSum =
        a * e - b * d + (a * i - c * g) + (e * i - f * h);
    const det = determinant3x3(m);

    const p = minorSum - (trace * trace) / 3;
    const q =
        (-2 * trace * trace * trace) / 27 + (trace * minorSum) / 3 - det;

    const discriminant = (q * q) / 4 + (p * p * p) / 27;
    const realRoots = [];

    if (discriminant > EPSILON) {
        const sqrtD = Math.sqrt(discriminant);
        const u = Math.cbrt(-q / 2 + sqrtD);
        const v = Math.cbrt(-q / 2 - sqrtD);
        realRoots.push(cleanZero(u + v + trace / 3));
    } else if (Math.abs(discriminant) <= EPSILON) {
        const u = Math.cbrt(-q / 2);
        realRoots.push(cleanZero(2 * u + trace / 3));
        const doubleRoot = cleanZero(-u + trace / 3);
        if (Math.abs(doubleRoot - realRoots[0]) > EPSILON) {
            realRoots.push(doubleRoot);
        }
    } else {
        const r = Math.sqrt(-((p * p * p) / 27));
        const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
        const twoSqrtNegP3 = 2 * Math.sqrt(-p / 3);
        for (let k = 0; k < 3; k += 1) {
            const root = cleanZero(
                twoSqrtNegP3 * Math.cos((phi + 2 * Math.PI * k) / 3) + trace / 3
            );
            if (!realRoots.some((existing) => Math.abs(existing - root) < 1e-6)) {
                realRoots.push(root);
            }
        }
    }

    realRoots.sort((x, y) => y - x);

    const eigenvectors = realRoots.map((lambda) => {
        const shifted = [
            [a - lambda, b, c],
            [d, e - lambda, f],
            [g, h, i - lambda],
        ];
        return solveNullVector3x3(shifted);
    });

    return {
        type: realRoots.length === 3 ? "real" : "partial-real",
        eigenvalues: realRoots,
        eigenvectors,
    };
}

export function interpolateMatrix(targetMatrix, t, startMatrix = null) {
    const size = validateMatrix(targetMatrix);
    const clampedT = Math.max(0, Math.min(1, Number(t)));
    const base =
        startMatrix !== null
            ? startMatrix
            : size === 2
                ? createIdentity2x2()
                : createIdentity3x3();
    validateMatrix(base, size);

    const frame = Array.from({ length: size }, () => Array(size).fill(0));
    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
            const val = base[r][c] + (targetMatrix[r][c] - base[r][c]) * clampedT;
            frame[r][c] = cleanZero(val);
        }
    }
    return frame;
}

export function buildInterpolationFrames(targetMatrix, steps = 24, startMatrix = null) {
    const count = Math.max(2, Math.floor(Number(steps) || 24));
    const frames = [];
    for (let i = 0; i < count; i += 1) {
        const t = i / (count - 1);
        frames.push({
            step: i,
            t: cleanZero(t),
            matrix: interpolateMatrix(targetMatrix, t, startMatrix),
        });
    }
    return frames;
}
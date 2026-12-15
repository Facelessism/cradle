import {
    determinant,
    inverseMatrix,
    computeRank,
    eigen2x2,
    eigen3x3,
    interpolateMatrix,
    transformVector2D,
    transformVector3D,
} from "./matrixMath.js";

const PRESETS_2D = Object.freeze({
    shear: [
        [1, 1.2],
        [0, 1],
    ],
    rotation: [
        [0.7071, -0.7071],
        [0.7071, 0.7071],
    ],
    scale: [
        [2, 0],
        [0, 0.5],
    ],
    reflection: [
        [0, 1],
        [1, 0],
    ],
    singular: [
        [1, 2],
        [0.5, 1],
    ],
});

const PRESETS_3D = Object.freeze({
    shear: [
        [1, 0.6, 0.2],
        [0, 1, 0.4],
        [0, 0, 1],
    ],
    rotation: [
        [0.7071, -0.7071, 0],
        [0.7071, 0.7071, 0],
        [0, 0, 1],
    ],
    scale: [
        [1.8, 0, 0],
        [0, 0.6, 0],
        [0, 0, 1.4],
    ],
    reflection: [
        [0, 1, 0],
        [1, 0, 0],
        [0, 0, 1],
    ],
    singular: [
        [1, 2, 3],
        [2, 4, 6],
        [0, 0, 1],
    ],
});

function formatMatrixText(matrix) {
    if (!matrix) {
        return "Singular matrix (det = 0): inverse does not exist.";
    }
    return matrix
        .map(
            (row) =>
                `[ ${row.map((v) => v.toFixed(3).padStart(7, " ")).join("  ")} ]`
        )
        .join("\n");
}

function project3DToCanvas(vec3, originX, originY, scale) {
    const isoX = vec3.x - 0.52 * vec3.z;
    const isoY = vec3.y - 0.36 * vec3.z;
    return {
        x: originX + isoX * scale,
        y: originY - isoY * scale,
    };
}

function drawArrow(ctx, x1, y1, x2, y2, color, lineWidth = 2.6) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = 10;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
        x2 - headLen * Math.cos(angle - Math.PI / 6),
        y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
        x2 - headLen * Math.cos(angle + Math.PI / 6),
        y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function render2DScene(ctx, width, height, currentMatrix, eigenInfo) {
    const originX = width / 2;
    const originY = height / 2;
    const scale = 68;
    const extent = 6;

    ctx.fillStyle = "#060a14";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1;
    for (let i = -extent; i <= extent; i += 1) {
        ctx.beginPath();
        ctx.moveTo(originX + i * scale, 0);
        ctx.lineTo(originX + i * scale, height);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, originY - i * scale);
        ctx.lineTo(width, originY - i * scale);
        ctx.stroke();
    }

    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 1.25;
    for (let i = -extent; i <= extent; i += 1) {
        const pStart = transformVector2D(currentMatrix, { x: i, y: -extent });
        const pEnd = transformVector2D(currentMatrix, { x: i, y: extent });
        ctx.beginPath();
        ctx.moveTo(originX + pStart.x * scale, originY - pStart.y * scale);
        ctx.lineTo(originX + pEnd.x * scale, originY - pEnd.y * scale);
        ctx.stroke();

        const hStart = transformVector2D(currentMatrix, { x: -extent, y: i });
        const hEnd = transformVector2D(currentMatrix, { x: extent, y: i });
        ctx.beginPath();
        ctx.moveTo(originX + hStart.x * scale, originY - hStart.y * scale);
        ctx.lineTo(originX + hEnd.x * scale, originY - hEnd.y * scale);
        ctx.stroke();
    }

    const iHat = transformVector2D(currentMatrix, { x: 1, y: 0 });
    const jHat = transformVector2D(currentMatrix, { x: 0, y: 1 });
    const ijSum = { x: iHat.x + jHat.x, y: iHat.y + jHat.y };

    ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    ctx.lineTo(originX + iHat.x * scale, originY - iHat.y * scale);
    ctx.lineTo(originX + ijSum.x * scale, originY - ijSum.y * scale);
    ctx.lineTo(originX + jHat.x * scale, originY - jHat.y * scale);
    ctx.closePath();
    ctx.fill();

    if (eigenInfo.eigenvectors.length > 0) {
        ctx.save();
        ctx.strokeStyle = "#f59e0b";
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 1.6;
        for (const ev of eigenInfo.eigenvectors) {
            ctx.beginPath();
            ctx.moveTo(originX - ev.x * scale * 5, originY + ev.y * scale * 5);
            ctx.lineTo(originX + ev.x * scale * 5, originY - ev.y * scale * 5);
            ctx.stroke();
        }
        ctx.restore();
    }

    drawArrow(
        ctx,
        originX,
        originY,
        originX + iHat.x * scale,
        originY - iHat.y * scale,
        "#34d399"
    );
    drawArrow(
        ctx,
        originX,
        originY,
        originX + jHat.x * scale,
        originY - jHat.y * scale,
        "#f43f5e"
    );
}

function render3DScene(ctx, width, height, currentMatrix, eigenInfo) {
    const originX = width / 2;
    const originY = height / 2 + 20;
    const scale = 95;

    ctx.fillStyle = "#060a14";
    ctx.fillRect(0, 0, width, height);

    const unitCorners = [
        { x: 0, y: 0, z: 0 },
        { x: 1, y: 0, z: 0 },
        { x: 1, y: 1, z: 0 },
        { x: 0, y: 1, z: 0 },
        { x: 0, y: 0, z: 1 },
        { x: 1, y: 0, z: 1 },
        { x: 1, y: 1, z: 1 },
        { x: 0, y: 1, z: 1 },
    ];

    const cubeEdges = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7],
    ];

    const projected = unitCorners.map((pt) =>
        project3DToCanvas(transformVector3D(currentMatrix, pt), originX, originY, scale)
    );

    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1.5;
    for (const [u, v] of cubeEdges) {
        ctx.beginPath();
        ctx.moveTo(projected[u].x, projected[u].y);
        ctx.lineTo(projected[v].x, projected[v].y);
        ctx.stroke();
    }

    if (eigenInfo.eigenvectors.length > 0) {
        ctx.save();
        ctx.strokeStyle = "#f59e0b";
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        for (const ev of eigenInfo.eigenvectors) {
            const pNeg = project3DToCanvas(
                { x: -ev.x * 1.8, y: -ev.y * 1.8, z: -ev.z * 1.8 },
                originX,
                originY,
                scale
            );
            const pPos = project3DToCanvas(
                { x: ev.x * 1.8, y: ev.y * 1.8, z: ev.z * 1.8 },
                originX,
                originY,
                scale
            );
            ctx.beginPath();
            ctx.moveTo(pNeg.x, pNeg.y);
            ctx.lineTo(pPos.x, pPos.y);
            ctx.stroke();
        }
        ctx.restore();
    }

    const i3 = project3DToCanvas(
        transformVector3D(currentMatrix, { x: 1, y: 0, z: 0 }),
        originX,
        originY,
        scale
    );
    const j3 = project3DToCanvas(
        transformVector3D(currentMatrix, { x: 0, y: 1, z: 0 }),
        originX,
        originY,
        scale
    );
    const k3 = project3DToCanvas(
        transformVector3D(currentMatrix, { x: 0, y: 0, z: 1 }),
        originX,
        originY,
        scale
    );

    drawArrow(ctx, originX, originY, i3.x, i3.y, "#34d399");
    drawArrow(ctx, originX, originY, j3.x, j3.y, "#f43f5e");
    drawArrow(ctx, originX, originY, k3.x, k3.y, "#38bdf8");
}

function init() {
    const canvas = document.getElementById("transform-canvas");
    const dimSelect = document.getElementById("dimension-select");
    const matrixInputsEl = document.getElementById("matrix-inputs");
    const propsListEl = document.getElementById("properties-list");
    const inverseOutEl = document.getElementById("inverse-output");
    const interpSlider = document.getElementById("interp-slider");
    const interpValEl = document.getElementById("interp-val");
    const animateBtn = document.getElementById("animate-btn");
    const legendKEl = document.getElementById("legend-k");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");

    if (!canvas || !dimSelect || !matrixInputsEl || !propsListEl) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let dim = 2;
    let targetMatrix = PRESETS_2D.shear.map((r) => r.slice());
    let animFrameId = null;

    function buildMatrixInputs() {
        matrixInputsEl.className = dim === 2 ? "matrix-grid-2" : "matrix-grid-3";
        matrixInputsEl.replaceChildren();
        if (legendKEl) {
            legendKEl.hidden = dim !== 3;
        }

        for (let r = 0; r < dim; r += 1) {
            for (let c = 0; c < dim; c += 1) {
                const input = document.createElement("input");
                input.type = "number";
                input.step = "0.1";
                input.className = "matrix-cell";
                input.value = String(targetMatrix[r][c]);
                input.setAttribute("aria-label", `Row ${r + 1} Column ${c + 1}`);
                input.addEventListener("input", () => {
                    const parsed = Number(input.value);
                    targetMatrix[r][c] = Number.isFinite(parsed) ? parsed : 0;
                    update();
                });
                matrixInputsEl.appendChild(input);
            }
        }
    }

    function renderProperties(det, rank, eigenInfo) {
        propsListEl.replaceChildren();

        const eigenValText =
            eigenInfo.type === "complex"
                ? eigenInfo.eigenvalues
                    .map((z) => `${z.real.toFixed(2)} ${z.imag >= 0 ? "+" : "-"} ${Math.abs(z.imag).toFixed(2)}i`)
                    .join(", ")
                : eigenInfo.eigenvalues.map((v) => v.toFixed(3)).join(", ");

        const eigenVecText =
            eigenInfo.eigenvectors.length === 0
                ? "No real eigenvectors"
                : eigenInfo.eigenvectors
                    .map((v) =>
                        dim === 2
                            ? `(${v.x.toFixed(2)}, ${v.y.toFixed(2)})`
                            : `(${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`
                    )
                    .join(" | ");

        const rows = [
            ["Determinant det(A)", det.toFixed(4)],
            ["Matrix Rank", `${rank} / ${dim}`],
            ["Invertible", Math.abs(det) > 1e-9 ? "Yes" : "No (Singular)"],
            ["Eigenvalues (λ)", eigenValText || "—"],
            ["Eigenvectors", eigenVecText],
        ];

        for (const [label, value] of rows) {
            const row = document.createElement("div");
            row.className = "prop-row";
            const dt = document.createElement("dt");
            dt.textContent = label;
            const dd = document.createElement("dd");
            dd.textContent = value;
            row.append(dt, dd);
            propsListEl.appendChild(row);
        }
    }

    function update() {
        const t = Number(interpSlider?.value ?? 1);
        if (interpValEl) {
            interpValEl.textContent = t.toFixed(2);
        }

        const interpolated = interpolateMatrix(targetMatrix, t);
        const det = determinant(targetMatrix);
        const rank = computeRank(targetMatrix);
        const inv = inverseMatrix(targetMatrix);
        const eigenInfo = dim === 2 ? eigen2x2(targetMatrix) : eigen3x3(targetMatrix);

        renderProperties(det, rank, eigenInfo);
        if (inverseOutEl) {
            inverseOutEl.textContent = formatMatrixText(inv);
        }

        if (dim === 2) {
            render2DScene(ctx, canvas.width, canvas.height, interpolated, eigenInfo);
        } else {
            render3DScene(ctx, canvas.width, canvas.height, interpolated, eigenInfo);
        }
    }

    dimSelect.addEventListener("change", () => {
        dim = Number(dimSelect.value) === 3 ? 3 : 2;
        targetMatrix = (dim === 2 ? PRESETS_2D.shear : PRESETS_3D.shear).map((r) =>
            r.slice()
        );
        buildMatrixInputs();
        update();
    });

    interpSlider?.addEventListener("input", update);

    animateBtn?.addEventListener("click", () => {
        if (animFrameId !== null) {
            cancelAnimationFrame(animFrameId);
            animFrameId = null;
        }
        const durationMs = 1100;
        const startTime = performance.now();

        function step(now) {
            const progress = Math.min(1, (now - startTime) / durationMs);
            const eased = 1 - (1 - progress) ** 3;
            if (interpSlider) {
                interpSlider.value = eased.toFixed(3);
            }
            update();
            if (progress < 1) {
                animFrameId = requestAnimationFrame(step);
            } else {
                animFrameId = null;
            }
        }

        animFrameId = requestAnimationFrame(step);
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const key = btn.dataset.preset;
            const bank = dim === 2 ? PRESETS_2D : PRESETS_3D;
            if (key && bank[key]) {
                targetMatrix = bank[key].map((r) => r.slice());
                if (interpSlider) interpSlider.value = "1";
                buildMatrixInputs();
                update();
            }
        });
    });

    buildMatrixInputs();
    update();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
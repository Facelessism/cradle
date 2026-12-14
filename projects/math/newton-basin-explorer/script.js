import {
    ROOT_COLORS,
    PRESET_POLYNOMIALS,
    normalizeCoefficients,
    solveRootsDurandKerner,
    traceNewtonOrbit,
    pixelToComplex,
    renderNewtonBasinBuffer,
} from "./polynomialMath.js";

function parseCoefficientsInput(raw) {
    const parts = raw
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s !== "");

    if (parts.length < 2) {
        throw new Error("Enter at least 2 comma-separated coefficients (degree >= 1).");
    }

    const nums = parts.map((token, idx) => {
        const val = Number(token);
        if (!Number.isFinite(val)) {
            throw new Error(`Invalid number "${token}" at degree ${idx}.`);
        }
        return val;
    });

    return normalizeCoefficients(nums);
}

function complexToCanvas(z, width, height, viewport) {
    const aspect = width / height;
    const spanY = 3.2 / viewport.zoom;
    const spanX = spanY * aspect;
    const minRe = viewport.centerRe - spanX / 2;
    const maxIm = viewport.centerIm + spanY / 2;

    return {
        x: ((z.re - minRe) / spanX) * width,
        y: ((maxIm - z.im) / spanY) * height,
    };
}

function formatComplex(z) {
    const sign = z.im >= 0 ? "+" : "-";
    return `${z.re.toFixed(4)} ${sign} ${Math.abs(z.im).toFixed(4)}i`;
}

function init() {
    const canvas = document.getElementById("basin-canvas");
    const presetSelect = document.getElementById("preset-select");
    const coeffsInput = document.getElementById("coeffs-input");
    const iterRange = document.getElementById("iter-range");
    const iterVal = document.getElementById("iter-val");
    const dampingRange = document.getElementById("damping-range");
    const dampingVal = document.getElementById("damping-val");
    const zoomInBtn = document.getElementById("zoom-in-btn");
    const resetViewBtn = document.getElementById("reset-view-btn");
    const statusBanner = document.getElementById("solver-status");
    const rootsListEl = document.getElementById("roots-list");
    const orbitReadoutEl = document.getElementById("orbit-readout");
    const zoomReadoutEl = document.getElementById("zoom-readout");

    if (!canvas || !presetSelect || !coeffsInput || !rootsListEl) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const viewport = { centerRe: 0, centerIm: 0, zoom: 1.0 };
    let currentCoeffs = normalizeCoefficients([-1, 0, 0, 1]);
    let currentRoots = [];
    let baseBasinImage = null;
    let activeOrbit = null;

    function renderRootsList(roots) {
        rootsListEl.replaceChildren();
        roots.forEach((root, idx) => {
            const row = document.createElement("div");
            row.className = "root-row";

            const swatch = document.createElement("span");
            swatch.className = "root-swatch";
            const rgb = ROOT_COLORS[idx % ROOT_COLORS.length];
            swatch.style.backgroundColor = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

            const text = document.createElement("span");
            text.textContent = `r${idx + 1} = ${formatComplex(root)}`;

            row.append(swatch, text);
            rootsListEl.appendChild(row);
        });
    }

    function paintScene() {
        if (baseBasinImage) {
            ctx.putImageData(baseBasinImage, 0, 0);
        }

        currentRoots.forEach((root, idx) => {
            const pt = complexToCanvas(root, canvas.width, canvas.height, viewport);
            const rgb = ROOT_COLORS[idx % ROOT_COLORS.length];

            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
            ctx.fillStyle = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = "#ffffff";
            ctx.stroke();
        });

        if (activeOrbit && activeOrbit.path.length > 1) {
            ctx.save();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.beginPath();

            activeOrbit.path.forEach((zPt, idx) => {
                const cPt = complexToCanvas(zPt, canvas.width, canvas.height, viewport);
                if (idx === 0) ctx.moveTo(cPt.x, cPt.y);
                else ctx.lineTo(cPt.x, cPt.y);
            });
            ctx.stroke();

            for (const zPt of activeOrbit.path) {
                const cPt = complexToCanvas(zPt, canvas.width, canvas.height, viewport);
                ctx.beginPath();
                ctx.arc(cPt.x, cPt.y, 3, 0, Math.PI * 2);
                ctx.fillStyle = "#f8fafc";
                ctx.fill();
            }
            ctx.restore();
        }
    }

    function recomputeBasin() {
        try {
            currentCoeffs = parseCoefficientsInput(coeffsInput.value);
            const solved = solveRootsDurandKerner(currentCoeffs);
            currentRoots = solved.roots;

            const maxIterations = Number(iterRange?.value ?? 40);
            const dampingRe = Number(dampingRange?.value ?? 1.0);

            const rgba = renderNewtonBasinBuffer({
                width: canvas.width,
                height: canvas.height,
                coeffs: currentCoeffs,
                roots: currentRoots,
                viewport,
                maxIterations,
                damping: { re: dampingRe, im: 0 },
            });

            baseBasinImage = new ImageData(rgba, canvas.width, canvas.height);

            if (activeOrbit) {
                activeOrbit = traceNewtonOrbit(
                    currentCoeffs,
                    activeOrbit.start,
                    currentRoots,
                    {
                        maxIterations,
                        damping: { re: dampingRe, im: 0 },
                    }
                );
            }

            statusBanner.classList.remove("is-error");
            statusBanner.textContent = `Solved degree ${solved.degree} polynomial in ${solved.iterations} Durand-Kerner iterations.`;

            if (zoomReadoutEl) {
                zoomReadoutEl.textContent = `Zoom: ${viewport.zoom.toFixed(2)}×`;
            }

            renderRootsList(currentRoots);
            paintScene();
        } catch (err) {
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
            rootsListEl.replaceChildren();
        }
    }

    presetSelect.addEventListener("change", () => {
        const preset = PRESET_POLYNOMIALS[presetSelect.value];
        if (!preset) return;
        coeffsInput.value = preset.coeffs.join(", ");
        viewport.centerRe = preset.viewport.centerRe;
        viewport.centerIm = preset.viewport.centerIm;
        viewport.zoom = preset.viewport.zoom;
        activeOrbit = null;
        recomputeBasin();
    });

    coeffsInput.addEventListener("input", () => {
        activeOrbit = null;
        recomputeBasin();
    });

    iterRange?.addEventListener("input", () => {
        if (iterVal) iterVal.textContent = iterRange.value;
        recomputeBasin();
    });

    dampingRange?.addEventListener("input", () => {
        if (dampingVal) dampingVal.textContent = Number(dampingRange.value).toFixed(2);
        recomputeBasin();
    });

    zoomInBtn?.addEventListener("click", () => {
        viewport.zoom = Math.min(1e6, viewport.zoom * 2);
        recomputeBasin();
    });

    resetViewBtn?.addEventListener("click", () => {
        viewport.centerRe = 0;
        viewport.centerIm = 0;
        viewport.zoom = 1.0;
        activeOrbit = null;
        if (orbitReadoutEl) {
            orbitReadoutEl.textContent = "Click any complex point z₀ to trace Newton's orbit";
        }
        recomputeBasin();
    });

    canvas.addEventListener("click", (e) => {
        const rect = canvas.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
        const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
        const z0 = pixelToComplex(px, py, canvas.width, canvas.height, viewport);

        activeOrbit = traceNewtonOrbit(currentCoeffs, z0, currentRoots, {
            maxIterations: Number(iterRange?.value ?? 40),
            damping: { re: Number(dampingRange?.value ?? 1.0), im: 0 },
        });

        if (orbitReadoutEl) {
            const targetStr =
                activeOrbit.matchedRootIndex >= 0
                    ? `converged to r${activeOrbit.matchedRootIndex + 1} in ${activeOrbit.iterations} steps`
                    : `did not converge within ${activeOrbit.iterations} steps`;
            orbitReadoutEl.textContent = `z₀ = ${formatComplex(z0)} → ${targetStr}`;
        }

        paintScene();
    });

    canvas.addEventListener(
        "wheel",
        (e) => {
            e.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
            const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
            const before = pixelToComplex(px, py, canvas.width, canvas.height, viewport);
            const factor = e.deltaY < 0 ? 1.4 : 1 / 1.4;
            viewport.zoom = Math.max(0.5, Math.min(1e6, viewport.zoom * factor));
            const after = pixelToComplex(px, py, canvas.width, canvas.height, viewport);
            viewport.centerRe += before.re - after.re;
            viewport.centerIm += before.im - after.im;
            recomputeBasin();
        },
        { passive: false }
    );

    recomputeBasin();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
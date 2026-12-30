import {
    CLUSTER_COLORS,
    generateClusteredDataset,
    initializeCentroids,
    assignClusters,
    stepKMeans,
    computeClusterCounts,
} from "./kmeansEngine.js";

function init() {
    const presetSelect = document.getElementById("preset-select");
    const initSelect = document.getElementById("init-select");
    const kRange = document.getElementById("k-range");
    const kVal = document.getElementById("k-val");
    const stepBtn = document.getElementById("step-btn");
    const runBtn = document.getElementById("run-btn");
    const reinitBtn = document.getElementById("reinit-btn");
    const regenBtn = document.getElementById("regen-btn");
    const clearPointsBtn = document.getElementById("clear-points-btn");
    const statusBanner = document.getElementById("status-banner");
    const canvas = document.getElementById("km-canvas");
    const statIter = document.getElementById("stat-iter");
    const statInertia = document.getElementById("stat-inertia");
    const statShift = document.getElementById("stat-shift");
    const statStatus = document.getElementById("stat-status");
    const clusterLegend = document.getElementById("cluster-legend");

    if (!canvas || !presetSelect || !initSelect || !kRange || !clusterLegend) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let seed = 2026;
    let state = {
        points: [],
        centroids: [],
        iteration: 0,
        inertia: 0,
        maxShift: 0,
        converged: false,
    };
    let runTimer = null;

    function stopAutoRun() {
        if (runTimer !== null) {
            clearTimeout(runTimer);
            runTimer = null;
        }
    }

    function resetCentroids() {
        stopAutoRun();
        const k = Number(kRange.value) || 3;
        const method = initSelect.value || "kmeans++";
        const centroids = initializeCentroids(state.points, k, method, seed + 17);
        const assigned = assignClusters(
            state.points.map((p) => ({ x: p.x, y: p.y, cluster: -1 })),
            centroids
        );
        state = {
            points: assigned.points,
            centroids,
            iteration: 0,
            inertia: assigned.inertia,
            maxShift: 0,
            converged: false,
        };
        render();
    }

    function regeneratePoints() {
        stopAutoRun();
        const preset = presetSelect.value || "blobs";
        state.points = generateClusteredDataset(preset, 96, seed);
        resetCentroids();
    }

    function drawCanvas() {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let y = 0; y <= h; y += 64) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        for (const p of state.points) {
            if (p.cluster >= 0 && state.centroids[p.cluster]) {
                const c = state.centroids[p.cluster];
                ctx.strokeStyle = `${CLUSTER_COLORS[p.cluster % CLUSTER_COLORS.length]}33`;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x * w, p.y * h);
                ctx.lineTo(c.x * w, c.y * h);
                ctx.stroke();
            }
        }

        for (const p of state.points) {
            const color =
                p.cluster >= 0
                    ? CLUSTER_COLORS[p.cluster % CLUSTER_COLORS.length]
                    : "#94a3b8";
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(p.x * w, p.y * h, 4.5, 0, Math.PI * 2);
            ctx.fill();
        }

        state.centroids.forEach((c, idx) => {
            const cx = c.x * w;
            const cy = c.y * h;
            const color = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];

            ctx.fillStyle = color;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(cx, cy - 10);
            ctx.lineTo(cx + 10, cy);
            ctx.lineTo(cx, cy + 10);
            ctx.lineTo(cx - 10, cy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        });
    }

    function render() {
        if (kVal) kVal.textContent = String(kRange.value);
        if (statIter) statIter.textContent = String(state.iteration);
        if (statInertia) statInertia.textContent = state.inertia.toFixed(3);
        if (statShift) statShift.textContent = state.maxShift.toFixed(4);
        if (statStatus) {
            statStatus.textContent = state.converged ? "Converged" : state.iteration === 0 ? "Ready" : "Iterating";
        }

        const k = state.centroids.length;
        const counts = computeClusterCounts(state.points, k);
        clusterLegend.replaceChildren();
        counts.forEach((count, idx) => {
            const row = document.createElement("div");
            row.className = "legend-row";
            const label = document.createElement("span");
            label.className = "legend-label";
            const dot = document.createElement("span");
            dot.className = "legend-dot";
            dot.style.backgroundColor = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];
            label.append(dot, document.createTextNode(`Cluster ${idx + 1}`));
            const val = document.createElement("strong");
            val.textContent = `${count} pts`;
            row.append(label, val);
            clusterLegend.appendChild(row);
        });

        drawCanvas();
    }

    function performStep() {
        if (state.points.length === 0 || state.centroids.length === 0) return;
        state = stepKMeans(state);
        statusBanner.textContent = state.converged
            ? `Converged at iteration ${state.iteration} (inertia: ${state.inertia.toFixed(3)}).`
            : `Iteration ${state.iteration}: inertia ${state.inertia.toFixed(3)}, max shift ${state.maxShift.toFixed(4)}.`;
        render();
    }

    stepBtn?.addEventListener("click", () => {
        stopAutoRun();
        performStep();
    });

    runBtn?.addEventListener("click", () => {
        stopAutoRun();
        function tick() {
            if (state.converged || state.iteration >= 40) {
                runTimer = null;
                return;
            }
            performStep();
            runTimer = setTimeout(tick, 320);
        }
        tick();
    });

    reinitBtn?.addEventListener("click", () => {
        seed = (seed + 97) >>> 0;
        resetCentroids();
        statusBanner.textContent = "Re-initialized centroids.";
    });

    regenBtn?.addEventListener("click", () => {
        seed = (seed + 7919) >>> 0;
        regeneratePoints();
        statusBanner.textContent = "Generated a new dataset.";
    });

    clearPointsBtn?.addEventListener("click", () => {
        stopAutoRun();
        state = {
            points: [],
            centroids: [],
            iteration: 0,
            inertia: 0,
            maxShift: 0,
            converged: false,
        };
        render();
        statusBanner.textContent = "Canvas cleared. Click anywhere on the plot to add points.";
    });

    canvas.addEventListener("click", (e) => {
        const rect = canvas.getBoundingClientRect();
        const x = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
        const y = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
        state.points.push({ x, y, cluster: -1 });
        if (state.centroids.length === 0) {
            resetCentroids();
        } else {
            const assigned = assignClusters(state.points, state.centroids);
            state.points = assigned.points;
            state.inertia = assigned.inertia;
            state.converged = false;
            render();
        }
    });

    presetSelect.addEventListener("change", regeneratePoints);
    initSelect.addEventListener("change", resetCentroids);
    kRange.addEventListener("input", resetCentroids);

    regeneratePoints();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
import {
    computeDistance,
    runKMeans,
    runDbscan,
    computeSilhouetteScore,
    generateClusteringDataset,
} from "./clusteringMath.js";

const CLUSTER_COLORS = [
    "#38bdf8",
    "#f43f5e",
    "#10b981",
    "#f59e0b",
    "#a78bfa",
    "#fb7185",
    "#2dd4bf",
    "#fbbf24",
];

function hexToRgba(hex, alpha) {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function renderScene(canvas, points, result, options) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    ctx.fillStyle = "#060a14";
    ctx.fillRect(0, 0, size, size);

    if (
        result &&
        result.algorithm === "kmeans" &&
        options.showVoronoi &&
        result.centroids.length > 0
    ) {
        const res = 52;
        const cell = size / res;
        for (let gy = 0; gy < res; gy += 1) {
            const ny = 1 - ((gy + 0.5) / res) * 2;
            for (let gx = 0; gx < res; gx += 1) {
                const nx = ((gx + 0.5) / res) * 2 - 1;
                let bestCluster = 0;
                let bestDist = Infinity;
                for (let c = 0; c < result.centroids.length; c += 1) {
                    const d = computeDistance({ x: nx, y: ny }, result.centroids[c], result.metric);
                    if (d < bestDist) {
                        bestDist = d;
                        bestCluster = c;
                    }
                }
                const color = CLUSTER_COLORS[bestCluster % CLUSTER_COLORS.length];
                ctx.fillStyle = hexToRgba(color, 0.14);
                ctx.fillRect(gx * cell, gy * cell, cell + 0.6, cell + 0.6);
            }
        }
    }

    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();

    points.forEach((pt, idx) => {
        const px = ((pt.x + 1) / 2) * size;
        const py = ((1 - pt.y) / 2) * size;
        const clusterId = result ? result.assignments[idx] : 0;

        if (clusterId === -1) {
            ctx.beginPath();
            ctx.arc(px, py, 4.5, 0, Math.PI * 2);
            ctx.strokeStyle = "#94a3b8";
            ctx.lineWidth = 1.6;
            ctx.stroke();
            return;
        }

        const color = CLUSTER_COLORS[clusterId % CLUSTER_COLORS.length];
        const pointType = result?.pointTypes?.[idx] || "core";
        const radius = pointType === "border" ? 3.8 : 4.8;

        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = "#05070d";
        ctx.stroke();
    });

    if (result && result.algorithm === "kmeans") {
        result.centroids.forEach((centroid, idx) => {
            const cx = ((centroid.x + 1) / 2) * size;
            const cy = ((1 - centroid.y) / 2) * size;
            const color = CLUSTER_COLORS[idx % CLUSTER_COLORS.length];

            ctx.save();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(cx - 7, cy - 7);
            ctx.lineTo(cx + 7, cy + 7);
            ctx.moveTo(cx + 7, cy - 7);
            ctx.lineTo(cx - 7, cy + 7);
            ctx.stroke();

            ctx.strokeStyle = color;
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.restore();
        });
    }
}

function renderMetrics(dlEl, rows) {
    dlEl.replaceChildren();
    for (const [label, value] of rows) {
        const row = document.createElement("div");
        row.className = "metric-row";
        const dt = document.createElement("dt");
        dt.textContent = label;
        const dd = document.createElement("dd");
        dd.textContent = value;
        row.append(dt, dd);
        dlEl.appendChild(row);
    }
}

function init() {
    const canvas = document.getElementById("cluster-canvas");
    const algoSelect = document.getElementById("algorithm-select");
    const datasetSelect = document.getElementById("dataset-select");
    const metricSelect = document.getElementById("metric-select");
    const kmeansBox = document.getElementById("kmeans-controls");
    const dbscanBox = document.getElementById("dbscan-controls");
    const kRange = document.getElementById("k-range");
    const kVal = document.getElementById("k-val");
    const seedInput = document.getElementById("seed-input");
    const voronoiToggle = document.getElementById("voronoi-toggle");
    const epsRange = document.getElementById("eps-range");
    const epsVal = document.getElementById("eps-val");
    const minPtsRange = document.getElementById("minpts-range");
    const minPtsVal = document.getElementById("minpts-val");
    const regenBtn = document.getElementById("regenerate-btn");
    const clearBtn = document.getElementById("clear-points-btn");
    const pointXInput = document.getElementById("point-x-input");
    const pointYInput = document.getElementById("point-y-input");
    const addPointBtn = document.getElementById("add-point-btn");
    const summaryBadge = document.getElementById("summary-badge");
    const metricsList = document.getElementById("metrics-list");

    if (!canvas || !algoSelect || !datasetSelect || !metricSelect || !metricsList) return;

    let points = generateClusteringDataset(datasetSelect.value, 150, 42);

    function evaluate() {
        const algo = algoSelect.value;
        const metric = metricSelect.value;
        if (kmeansBox) kmeansBox.hidden = algo !== "kmeans";
        if (dbscanBox) dbscanBox.hidden = algo !== "dbscan";

        if (points.length === 0) {
            renderScene(canvas, points, null, { showVoronoi: false });
            if (summaryBadge) summaryBadge.textContent = "0 Points";
            renderMetrics(metricsList, [["Status", "Click on the canvas to add points."]]);
            return;
        }

        if (algo === "kmeans") {
            const requestedK = Math.min(points.length, Number(kRange.value) || 3);
            const seed = Number(seedInput.value) || 42;
            const result = runKMeans(points, {
                k: requestedK,
                metric,
                seed,
            });
            const silhouette = computeSilhouetteScore(points, result.assignments, metric);

            if (summaryBadge) {
                summaryBadge.textContent = `${result.k} Clusters • ${result.iterations} Iter`;
            }
            renderMetrics(metricsList, [
                ["Total Points", String(points.length)],
                ["Converged Iterations", String(result.iterations)],
                ["Cluster Inertia (WCSS)", result.inertia.toFixed(4)],
                ["Mean Silhouette Score", silhouette.toFixed(3)],
            ]);

            renderScene(canvas, points, result, {
                showVoronoi: Boolean(voronoiToggle?.checked),
            });
        } else {
            const eps = Number(epsRange.value) || 0.18;
            const minPts = Number(minPtsRange.value) || 4;
            const result = runDbscan(points, { eps, minPts, metric });
            const silhouette = computeSilhouetteScore(points, result.assignments, metric);

            if (summaryBadge) {
                summaryBadge.textContent = `${result.clusterCount} Cluster(s) • ${result.noiseCount} Noise`;
            }
            renderMetrics(metricsList, [
                ["Discovered Clusters", String(result.clusterCount)],
                ["Core / Border Points", `${result.coreCount} / ${result.borderCount}`],
                ["Noise Outliers", String(result.noiseCount)],
                ["Cluster Inertia", result.inertia.toFixed(4)],
                ["Mean Silhouette Score", silhouette.toFixed(3)],
            ]);

            renderScene(canvas, points, result, { showVoronoi: false });
        }
    }

    algoSelect.addEventListener("change", evaluate);
    metricSelect.addEventListener("change", evaluate);

    datasetSelect.addEventListener("change", () => {
        points = generateClusteringDataset(
            datasetSelect.value,
            150,
            Number(seedInput?.value) || 42
        );
        evaluate();
    });

    kRange?.addEventListener("input", () => {
        if (kVal) kVal.textContent = kRange.value;
        evaluate();
    });

    seedInput?.addEventListener("change", evaluate);
    voronoiToggle?.addEventListener("change", evaluate);

    epsRange?.addEventListener("input", () => {
        if (epsVal) epsVal.textContent = Number(epsRange.value).toFixed(2);
        evaluate();
    });

    minPtsRange?.addEventListener("input", () => {
        if (minPtsVal) minPtsVal.textContent = minPtsRange.value;
        evaluate();
    });

    regenBtn?.addEventListener("click", () => {
        const nextSeed = Math.floor(Math.random() * 9000) + 100;
        if (seedInput) seedInput.value = String(nextSeed);
        points = generateClusteringDataset(datasetSelect.value, 150, nextSeed);
        evaluate();
    });

    clearBtn?.addEventListener("click", () => {
        points = [];
        evaluate();
    });

    function addPoint(x, y, inset = false) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        if (!inset && (Math.abs(x) > 1 || Math.abs(y) > 1)) return;
        const clamp = (v) => (inset ? Math.max(-0.96, Math.min(0.96, v)) : v);
        points.push({ x: clamp(x), y: clamp(y) });
        evaluate();
    }

    addPointBtn?.addEventListener("click", () => {
        if (pointXInput?.value.trim() === "" || pointYInput?.value.trim() === "") return;
        if (typeof pointXInput?.reportValidity === "function" && !pointXInput.reportValidity()) return;
        if (typeof pointYInput?.reportValidity === "function" && !pointYInput.reportValidity()) return;
        addPoint(Number(pointXInput.value), Number(pointYInput.value));
    });

    canvas.addEventListener("click", (e) => {
        const rect = canvas.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
        addPoint(nx, ny, true);
    });

    evaluate();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
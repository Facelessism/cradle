export const CLUSTER_COLORS = Object.freeze([
    "#38bdf8",
    "#10b981",
    "#f59e0b",
    "#f43f5e",
    "#a78bfa",
    "#fb923c",
]);

export function createSeededRandom(seed = 2026) {
    let state = seed >>> 0;
    return function next() {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

export function squaredDistance(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
}

export function generateClusteredDataset(
    preset = "blobs",
    pointCount = 90,
    seed = 2026
) {
    const rand = createSeededRandom(seed);
    const count = Math.max(12, Math.min(300, Math.floor(Number(pointCount) || 90)));
    const points = [];

    if (preset === "uniform") {
        for (let i = 0; i < count; i += 1) {
            points.push({
                x: 0.08 + rand() * 0.84,
                y: 0.08 + rand() * 0.84,
                cluster: -1,
            });
        }
        return points;
    }

    if (preset === "rings") {
        const half = Math.floor(count / 2);
        for (let i = 0; i < count; i += 1) {
            const isOuter = i >= half;
            const angle = rand() * Math.PI * 2;
            const radius = isOuter ? 0.31 + (rand() - 0.5) * 0.08 : 0.12 + (rand() - 0.5) * 0.06;
            points.push({
                x: Math.max(0.04, Math.min(0.96, 0.5 + Math.cos(angle) * radius)),
                y: Math.max(0.04, Math.min(0.96, 0.5 + Math.sin(angle) * radius)),
                cluster: -1,
            });
        }
        return points;
    }

    const centers = [
        { x: 0.25, y: 0.28 },
        { x: 0.72, y: 0.3 },
        { x: 0.5, y: 0.74 },
    ];

    for (let i = 0; i < count; i += 1) {
        const c = centers[i % centers.length];
        const u1 = Math.max(1e-6, rand());
        const u2 = rand();
        const gauss = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        const gaussY = Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2);
        points.push({
            x: Math.max(0.04, Math.min(0.96, c.x + gauss * 0.085)),
            y: Math.max(0.04, Math.min(0.96, c.y + gaussY * 0.085)),
            cluster: -1,
        });
    }

    return points;
}

export function initializeCentroids(points, k = 3, method = "kmeans++", seed = 42) {
    const safeK = Math.max(1, Math.min(6, Math.min(points.length, Math.floor(Number(k) || 3))));
    if (points.length === 0) return [];
    const rand = createSeededRandom(seed);

    if (method !== "kmeans++") {
        const chosen = new Set();
        const centroids = [];
        while (centroids.length < safeK && chosen.size < points.length) {
            const idx = Math.floor(rand() * points.length);
            if (chosen.has(idx)) continue;
            chosen.add(idx);
            centroids.push({ x: points[idx].x, y: points[idx].y });
        }
        return centroids;
    }

    const firstIdx = Math.floor(rand() * points.length);
    const centroids = [{ x: points[firstIdx].x, y: points[firstIdx].y }];

    while (centroids.length < safeK) {
        const distances = points.map((p) => {
            let minDist = Infinity;
            for (const c of centroids) {
                const d = squaredDistance(p, c);
                if (d < minDist) minDist = d;
            }
            return minDist;
        });

        const totalDist = distances.reduce((sum, d) => sum + d, 0);
        if (totalDist <= 0) {
            const fallback = points[centroids.length % points.length];
            centroids.push({ x: fallback.x, y: fallback.y });
            continue;
        }

        let threshold = rand() * totalDist;
        let selectedIdx = 0;
        for (let i = 0; i < distances.length; i += 1) {
            threshold -= distances[i];
            if (threshold <= 0) {
                selectedIdx = i;
                break;
            }
        }
        centroids.push({ x: points[selectedIdx].x, y: points[selectedIdx].y });
    }

    return centroids;
}

export function assignClusters(points, centroids) {
    let changed = false;
    let inertia = 0;

    const nextPoints = points.map((p) => {
        let bestCluster = -1;
        let bestDist = Infinity;
        for (let c = 0; c < centroids.length; c += 1) {
            const d = squaredDistance(p, centroids[c]);
            if (d < bestDist) {
                bestDist = d;
                bestCluster = c;
            }
        }
        if (p.cluster !== bestCluster) changed = true;
        if (Number.isFinite(bestDist)) inertia += bestDist;
        return { x: p.x, y: p.y, cluster: bestCluster };
    });

    return { points: nextPoints, changed, inertia };
}

export function updateCentroids(points, centroids, seed = 42) {
    const k = centroids.length;
    const sums = Array.from({ length: k }, () => ({ x: 0, y: 0, count: 0 }));

    for (const p of points) {
        if (p.cluster >= 0 && p.cluster < k) {
            sums[p.cluster].x += p.x;
            sums[p.cluster].y += p.y;
            sums[p.cluster].count += 1;
        }
    }

    const rand = createSeededRandom(seed);
    let maxShift = 0;

    const nextCentroids = centroids.map((c, idx) => {
        if (sums[idx].count === 0) {
            if (points.length === 0) return { x: c.x, y: c.y };
            const reseed = points[Math.floor(rand() * points.length)];
            return { x: reseed.x, y: reseed.y };
        }
        const nx = sums[idx].x / sums[idx].count;
        const ny = sums[idx].y / sums[idx].count;
        const shift = Math.hypot(nx - c.x, ny - c.y);
        if (shift > maxShift) maxShift = shift;
        return { x: nx, y: ny };
    });

    return { centroids: nextCentroids, maxShift };
}

export function stepKMeans(state) {
    const assigned = assignClusters(state.points, state.centroids);
    const updated = updateCentroids(assigned.points, state.centroids, 42 + state.iteration);
    const nextIteration = state.iteration + 1;
    const converged = !assigned.changed && updated.maxShift < 1e-5;

    return {
        points: assigned.points,
        centroids: updated.centroids,
        iteration: nextIteration,
        inertia: assigned.inertia,
        maxShift: updated.maxShift,
        converged,
    };
}

export function computeClusterCounts(points, k) {
    const counts = Array(k).fill(0);
    for (const p of points) {
        if (p.cluster >= 0 && p.cluster < k) {
            counts[p.cluster] += 1;
        }
    }
    return counts;
}
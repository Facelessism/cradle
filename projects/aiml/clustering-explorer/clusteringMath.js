export const VALID_METRICS = new Set(["euclidean", "manhattan"]);

export function createSeededRng(seed = 42) {
    let state = (Number(seed) >>> 0) || 1;
    return function nextRandom() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function computeDistance(a, b, metric = "euclidean") {
    if (!a || !b || typeof a.x !== "number" || typeof a.y !== "number" || typeof b.x !== "number" || typeof b.y !== "number") {
        throw new TypeError("Points must contain numeric x and y coordinates.");
    }
    if (!VALID_METRICS.has(metric)) {
        throw new Error(`Unsupported distance metric "${metric}". Allowed: euclidean, manhattan.`);
    }

    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);
    if (metric === "manhattan") {
        return dx + dy;
    }
    return Math.hypot(dx, dy);
}

export function computeClusterInertia(points, assignments, centroids, metric = "euclidean") {
    if (!Array.isArray(points) || !Array.isArray(assignments) || !Array.isArray(centroids)) {
        throw new TypeError("points, assignments, and centroids must be arrays.");
    }
    let inertia = 0;
    for (let i = 0; i < points.length; i += 1) {
        const clusterIdx = assignments[i];
        if (clusterIdx < 0 || clusterIdx >= centroids.length) continue;
        const dist = computeDistance(points[i], centroids[clusterIdx], metric);
        inertia += dist * dist;
    }
    return inertia;
}

export function initializeKMeansPlusPlus(points, k, metric = "euclidean", seed = 42) {
    if (!Array.isArray(points) || points.length === 0) {
        throw new Error("Cannot initialize centroids on an empty point set.");
    }
    const clusterCount = Math.floor(Number(k));
    if (!Number.isInteger(clusterCount) || clusterCount < 1 || clusterCount > points.length) {
        throw new RangeError(
            `Invalid cluster count k=${String(k)}: must be an integer between 1 and ${points.length}.`
        );
    }

    const rng = createSeededRng(seed);
    const centroids = [];
    const chosenIndices = new Set();

    const firstIdx = Math.floor(rng() * points.length);
    chosenIndices.add(firstIdx);
    centroids.push({ x: points[firstIdx].x, y: points[firstIdx].y });

    while (centroids.length < clusterCount) {
        const sqDistances = new Array(points.length).fill(0);
        let totalWeight = 0;

        for (let i = 0; i < points.length; i += 1) {
            if (chosenIndices.has(i)) {
                sqDistances[i] = 0;
                continue;
            }
            let minDist = Infinity;
            for (const centroid of centroids) {
                const d = computeDistance(points[i], centroid, metric);
                if (d < minDist) minDist = d;
            }
            const weight = minDist * minDist;
            sqDistances[i] = weight;
            totalWeight += weight;
        }

        if (totalWeight <= 1e-12) {
            for (let i = 0; i < points.length; i += 1) {
                if (!chosenIndices.has(i)) {
                    chosenIndices.add(i);
                    centroids.push({ x: points[i].x, y: points[i].y });
                    break;
                }
            }
            continue;
        }

        const threshold = rng() * totalWeight;
        let cumulative = 0;
        let selectedIdx = -1;

        for (let i = 0; i < points.length; i += 1) {
            if (chosenIndices.has(i)) continue;
            cumulative += sqDistances[i];
            if (cumulative >= threshold) {
                selectedIdx = i;
                break;
            }
        }

        if (selectedIdx === -1) {
            for (let i = points.length - 1; i >= 0; i -= 1) {
                if (!chosenIndices.has(i)) {
                    selectedIdx = i;
                    break;
                }
            }
        }

        chosenIndices.add(selectedIdx);
        centroids.push({ x: points[selectedIdx].x, y: points[selectedIdx].y });
    }

    return centroids;
}

export function runKMeans(points, options = {}) {
    if (!Array.isArray(points) || points.length === 0) {
        throw new Error("K-Means requires at least one data point.");
    }

    const k = Math.floor(Number(options.k ?? 3));
    const metric = options.metric || "euclidean";
    const maxIterations = Math.max(1, Math.floor(Number(options.maxIterations ?? 50)));
    const seed = Number(options.seed ?? 42);

    let centroids = initializeKMeansPlusPlus(points, k, metric, seed);
    let assignments = new Array(points.length).fill(0);
    const steps = [];

    for (let iter = 0; iter < maxIterations; iter += 1) {
        let changed = false;
        const nextAssignments = new Array(points.length);

        for (let i = 0; i < points.length; i += 1) {
            let bestCluster = 0;
            let bestDist = Infinity;
            for (let c = 0; c < k; c += 1) {
                const dist = computeDistance(points[i], centroids[c], metric);
                if (dist < bestDist) {
                    bestDist = dist;
                    bestCluster = c;
                }
            }
            nextAssignments[i] = bestCluster;
            if (nextAssignments[i] !== assignments[i]) {
                changed = true;
            }
        }

        assignments = nextAssignments;
        const inertia = computeClusterInertia(points, assignments, centroids, metric);
        steps.push({
            iteration: iter + 1,
            centroids: centroids.map((c) => ({ x: c.x, y: c.y })),
            assignments: assignments.slice(),
            inertia,
        });

        const sumsX = new Array(k).fill(0);
        const sumsY = new Array(k).fill(0);
        const counts = new Array(k).fill(0);

        for (let i = 0; i < points.length; i += 1) {
            const c = assignments[i];
            sumsX[c] += points[i].x;
            sumsY[c] += points[i].y;
            counts[c] += 1;
        }

        const nextCentroids = centroids.map((prevCentroid, c) => {
            if (counts[c] === 0) {
                let farthestIdx = 0;
                let maxMinDist = -1;
                for (let i = 0; i < points.length; i += 1) {
                    let dMin = Infinity;
                    for (let j = 0; j < k; j += 1) {
                        if (counts[j] === 0) continue;
                        const d = computeDistance(points[i], centroids[j], metric);
                        if (d < dMin) dMin = d;
                    }
                    if (dMin > maxMinDist) {
                        maxMinDist = dMin;
                        farthestIdx = i;
                    }
                }
                return { x: points[farthestIdx].x, y: points[farthestIdx].y };
            }

            return {
                x: sumsX[c] / counts[c],
                y: sumsY[c] / counts[c],
            };
        });

        const maxShift = nextCentroids.reduce((maxVal, cNext, idx) => {
            const shift = computeDistance(cNext, centroids[idx], metric);
            return Math.max(maxVal, shift);
        }, 0);

        centroids = nextCentroids;

        if (!changed && maxShift < 1e-6) {
            break;
        }
    }

    const finalInertia = computeClusterInertia(points, assignments, centroids, metric);

    return {
        algorithm: "kmeans",
        k,
        metric,
        centroids,
        assignments,
        inertia: finalInertia,
        iterations: steps.length,
        steps,
    };
}

export function runDbscan(points, options = {}) {
    if (!Array.isArray(points) || points.length === 0) {
        throw new Error("DBSCAN requires at least one data point.");
    }

    const eps = Number(options.eps ?? 0.16);
    if (!Number.isFinite(eps) || eps <= 0) {
        throw new RangeError(`Invalid epsilon (${String(options.eps)}): must be positive.`);
    }

    const minPts = Math.floor(Number(options.minPts ?? 4));
    if (!Number.isInteger(minPts) || minPts < 1) {
        throw new RangeError(`Invalid minPts (${String(options.minPts)}): must be an integer >= 1.`);
    }

    const metric = options.metric || "euclidean";
    const n = points.length;

    const neighborsList = Array.from({ length: n }, (_, i) => {
        const list = [];
        for (let j = 0; j < n; j += 1) {
            if (computeDistance(points[i], points[j], metric) <= eps) {
                list.push(j);
            }
        }
        return list;
    });

    const assignments = new Array(n).fill(-2);
    const pointTypes = new Array(n).fill("noise");
    let clusterId = 0;

    for (let i = 0; i < n; i += 1) {
        if (assignments[i] !== -2) {
            continue;
        }

        const neighbors = neighborsList[i];
        if (neighbors.length < minPts) {
            assignments[i] = -1;
            pointTypes[i] = "noise";
            continue;
        }

        const currentCluster = clusterId;
        clusterId += 1;
        assignments[i] = currentCluster;
        pointTypes[i] = "core";

        const queue = neighbors.slice();
        const inQueue = new Set(queue);

        while (queue.length > 0) {
            const candidateIdx = queue.shift();
            const candidateNeighbors = neighborsList[candidateIdx];

            if (assignments[candidateIdx] === -1) {
                assignments[candidateIdx] = currentCluster;
                pointTypes[candidateIdx] =
                    candidateNeighbors.length >= minPts ? "core" : "border";
            }

            if (assignments[candidateIdx] !== -2) {
                continue;
            }

            assignments[candidateIdx] = currentCluster;
            if (candidateNeighbors.length >= minPts) {
                pointTypes[candidateIdx] = "core";
                for (const nextNeighbor of candidateNeighbors) {
                    if (!inQueue.has(nextNeighbor)) {
                        inQueue.add(nextNeighbor);
                        queue.push(nextNeighbor);
                    }
                }
            } else {
                pointTypes[candidateIdx] = "border";
            }
        }
    }

    const centroids = Array.from({ length: clusterId }, (_, c) => {
        let sx = 0;
        let sy = 0;
        let count = 0;
        for (let i = 0; i < n; i += 1) {
            if (assignments[i] === c) {
                sx += points[i].x;
                sy += points[i].y;
                count += 1;
            }
        }
        return count > 0 ? { x: sx / count, y: sy / count } : { x: 0, y: 0 };
    });

    const clusteredPoints = [];
    const clusteredAssignments = [];
    for (let i = 0; i < n; i += 1) {
        if (assignments[i] >= 0) {
            clusteredPoints.push(points[i]);
            clusteredAssignments.push(assignments[i]);
        }
    }

    const inertia = computeClusterInertia(
        clusteredPoints,
        clusteredAssignments,
        centroids,
        metric
    );

    const noiseCount = assignments.filter((a) => a === -1).length;
    const coreCount = pointTypes.filter((t) => t === "core").length;
    const borderCount = pointTypes.filter((t) => t === "border").length;

    return {
        algorithm: "dbscan",
        eps,
        minPts,
        metric,
        clusterCount: clusterId,
        assignments,
        pointTypes,
        centroids,
        inertia,
        noiseCount,
        coreCount,
        borderCount,
    };
}

export function computeSilhouetteScore(points, assignments, metric = "euclidean") {
    const validIndices = [];
    const clusters = new Map();

    for (let i = 0; i < points.length; i += 1) {
        const cid = assignments[i];
        if (cid >= 0) {
            validIndices.push(i);
            if (!clusters.has(cid)) clusters.set(cid, []);
            clusters.get(cid).push(i);
        }
    }

    if (clusters.size < 2 || validIndices.length < 2) {
        return 0;
    }

    let silhouetteSum = 0;

    for (const idx of validIndices) {
        const ownCluster = assignments[idx];
        const ownMembers = clusters.get(ownCluster);

        let a = 0;
        if (ownMembers.length > 1) {
            let distSum = 0;
            for (const otherIdx of ownMembers) {
                if (otherIdx !== idx) {
                    distSum += computeDistance(points[idx], points[otherIdx], metric);
                }
            }
            a = distSum / (ownMembers.length - 1);
        }

        let b = Infinity;
        for (const [otherClusterId, members] of clusters.entries()) {
            if (otherClusterId === ownCluster) continue;
            let distSum = 0;
            for (const memberIdx of members) {
                distSum += computeDistance(points[idx], points[memberIdx], metric);
            }
            const meanDist = distSum / members.length;
            if (meanDist < b) b = meanDist;
        }

        const denom = Math.max(a, b);
        const s = denom > 0 ? (b - a) / denom : 0;
        silhouetteSum += s;
    }

    return silhouetteSum / validIndices.length;
}

export function generateClusteringDataset(preset = "blobs", count = 150, seed = 42) {
    const rng = createSeededRng(seed);
    const n = Math.max(20, Math.floor(count));
    const points = [];

    if (preset === "moons") {
        const half = Math.floor(n / 2);
        for (let i = 0; i < half; i += 1) {
            const angle = (i / half) * Math.PI;
            points.push({
                x: -0.25 + Math.cos(angle) * 0.55 + (rng() - 0.5) * 0.08,
                y: -0.1 + Math.sin(angle) * 0.55 + (rng() - 0.5) * 0.08,
            });
        }
        for (let i = 0; i < n - half; i += 1) {
            const angle = (i / (n - half)) * Math.PI;
            points.push({
                x: 0.25 + Math.cos(angle) * 0.55 + (rng() - 0.5) * 0.08,
                y: 0.15 - Math.sin(angle) * 0.55 + (rng() - 0.5) * 0.08,
            });
        }
        return points;
    }

    if (preset === "rings") {
        const innerCount = Math.floor(n * 0.4);
        for (let i = 0; i < innerCount; i += 1) {
            const theta = rng() * Math.PI * 2;
            const r = 0.22 + (rng() - 0.5) * 0.07;
            points.push({ x: Math.cos(theta) * r, y: Math.sin(theta) * r });
        }
        for (let i = innerCount; i < n; i += 1) {
            const theta = rng() * Math.PI * 2;
            const r = 0.72 + (rng() - 0.5) * 0.09;
            points.push({ x: Math.cos(theta) * r, y: Math.sin(theta) * r });
        }
        return points;
    }

    const centers = [
        { x: -0.52, y: 0.48 },
        { x: 0.54, y: 0.42 },
        { x: 0.0, y: -0.54 },
    ];

    const mainCount = preset === "blobs-outliers" ? Math.floor(n * 0.9) : n;
    for (let i = 0; i < mainCount; i += 1) {
        const center = centers[i % centers.length];
        const angle = rng() * Math.PI * 2;
        const radius = Math.sqrt(-2 * Math.log(Math.max(1e-6, rng()))) * 0.13;
        points.push({
            x: Math.max(-0.94, Math.min(0.94, center.x + Math.cos(angle) * radius)),
            y: Math.max(-0.94, Math.min(0.94, center.y + Math.sin(angle) * radius)),
        });
    }

    for (let i = mainCount; i < n; i += 1) {
        points.push({
            x: (rng() * 2 - 1) * 0.92,
            y: (rng() * 2 - 1) * 0.92,
        });
    }

    return points;
}
export const PRESET_DATASETS = Object.freeze({
    balanced: {
        name: "Balanced Classifier (Well-Separated)",
        description: "Synthetic validation scores with mild overlap around 0.5.",
        records: [
            { label: 1, score: 0.96 },
            { label: 1, score: 0.92 },
            { label: 1, score: 0.88 },
            { label: 1, score: 0.81 },
            { label: 1, score: 0.74 },
            { label: 1, score: 0.67 },
            { label: 1, score: 0.58 },
            { label: 1, score: 0.46 },
            { label: 1, score: 0.34 },
            { label: 0, score: 0.62 },
            { label: 0, score: 0.49 },
            { label: 0, score: 0.41 },
            { label: 0, score: 0.33 },
            { label: 0, score: 0.28 },
            { label: 0, score: 0.21 },
            { label: 0, score: 0.14 },
            { label: 0, score: 0.09 },
            { label: 0, score: 0.04 },
        ],
    },
    imbalanced: {
        name: "Imbalanced Fraud Detection (1:5)",
        description: "Highlights why PR-AUC and MCC matter more than accuracy under class imbalance.",
        records: [
            { label: 1, score: 0.94 },
            { label: 1, score: 0.83 },
            { label: 1, score: 0.68 },
            { label: 1, score: 0.42 },
            { label: 0, score: 0.78 },
            { label: 0, score: 0.56 },
            { label: 0, score: 0.48 },
            { label: 0, score: 0.39 },
            { label: 0, score: 0.31 },
            { label: 0, score: 0.27 },
            { label: 0, score: 0.23 },
            { label: 0, score: 0.19 },
            { label: 0, score: 0.15 },
            { label: 0, score: 0.12 },
            { label: 0, score: 0.09 },
            { label: 0, score: 0.07 },
            { label: 0, score: 0.06 },
            { label: 0, score: 0.04 },
            { label: 0, score: 0.03 },
            { label: 0, score: 0.02 },
        ],
    },
    perfect: {
        name: "Perfect Separation (AUC = 1.0)",
        description: "Every positive sample scores strictly higher than every negative sample.",
        records: [
            { label: 1, score: 0.98 },
            { label: 1, score: 0.91 },
            { label: 1, score: 0.84 },
            { label: 1, score: 0.77 },
            { label: 1, score: 0.69 },
            { label: 0, score: 0.44 },
            { label: 0, score: 0.32 },
            { label: 0, score: 0.21 },
            { label: 0, score: 0.11 },
            { label: 0, score: 0.03 },
        ],
    },
});

export function parseLabeledScores(rawText) {
    if (typeof rawText !== "string") {
        throw new TypeError("Dataset input must be a string.");
    }

    const lines = rawText.split(/\r?\n/);
    const records = [];

    for (let i = 0; i < lines.length; i += 1) {
        const trimmed = lines[i].trim();
        if (!trimmed || trimmed.startsWith("#")) continue;

        const parts = trimmed.split(/[,\s;|]+/).filter(Boolean);
        if (parts.length < 2) {
            throw new SyntaxError(
                `Line ${i + 1}: expected "label, score" pair, got "${trimmed}".`
            );
        }

        const rawLabel = parts[0].toLowerCase();
        let label;
        if (rawLabel === "1" || rawLabel === "true" || rawLabel === "pos" || rawLabel === "positive") {
            label = 1;
        } else if (rawLabel === "0" || rawLabel === "false" || rawLabel === "neg" || rawLabel === "negative") {
            label = 0;
        } else {
            throw new SyntaxError(
                `Line ${i + 1}: label "${parts[0]}" must be binary (0 or 1).`
            );
        }

        const score = Number(parts[1]);
        if (!Number.isFinite(score) || score < 0 || score > 1) {
            throw new RangeError(
                `Line ${i + 1}: probability score "${parts[1]}" must be between 0 and 1.`
            );
        }

        records.push({ label, score });
    }

    if (records.length === 0) {
        throw new Error("Dataset must contain at least one valid (label, score) pair.");
    }

    return records;
}

export function serializeLabeledScores(records) {
    return records.map((r) => `${r.label}, ${r.score.toFixed(2)}`).join("\n");
}

function safeDivide(numerator, denominator) {
    return denominator === 0 ? 0 : numerator / denominator;
}

export function computeConfusionMatrix(records, threshold = 0.5) {
    if (!Array.isArray(records) || records.length === 0) {
        throw new Error("Records must be a non-empty array.");
    }

    const thr = Math.max(0, Math.min(1, Number(threshold)));
    let tp = 0;
    let fp = 0;
    let tn = 0;
    let fn = 0;

    for (let i = 0; i < records.length; i += 1) {
        const rec = records[i];
        const predicted = rec.score >= thr ? 1 : 0;
        if (rec.label === 1 && predicted === 1) tp += 1;
        else if (rec.label === 0 && predicted === 1) fp += 1;
        else if (rec.label === 0 && predicted === 0) tn += 1;
        else fn += 1;
    }

    const total = tp + fp + tn + fn;
    const accuracy = safeDivide(tp + tn, total);
    const precision = safeDivide(tp, tp + fp);
    const recall = safeDivide(tp, tp + fn);
    const specificity = safeDivide(tn, tn + fp);
    const fpr = safeDivide(fp, fp + tn);
    const npv = safeDivide(tn, tn + fn);
    const f1 = safeDivide(2 * precision * recall, precision + recall);
    const youdenJ = recall + specificity - 1;

    const mccDenom = Math.sqrt((tp + fp) * (tp + fn) * (tn + fp) * (tn + fn));
    const mcc = mccDenom === 0 ? 0 : (tp * tn - fp * fn) / mccDenom;

    return {
        threshold: thr,
        total,
        tp,
        fp,
        tn,
        fn,
        accuracy,
        precision,
        recall,
        specificity,
        fpr,
        npv,
        f1,
        youdenJ,
        mcc,
    };
}

export function computeTrapezoidalAuc(points, xKey = "x", yKey = "y") {
    if (!Array.isArray(points) || points.length < 2) {
        return 0;
    }

    const sorted = points
        .slice()
        .sort((a, b) => (a[xKey] !== b[xKey] ? a[xKey] - b[xKey] : a[yKey] - b[yKey]));

    let area = 0;
    for (let i = 1; i < sorted.length; i += 1) {
        const dx = sorted[i][xKey] - sorted[i - 1][xKey];
        const avgY = (sorted[i][yKey] + sorted[i - 1][yKey]) / 2;
        area += dx * avgY;
    }
    return Math.max(0, Math.min(1, area));
}

export function computeCurvesAndAuc(records) {
    if (!Array.isArray(records) || records.length === 0) {
        throw new Error("Records must be a non-empty array.");
    }

    const positiveCount = records.filter((r) => r.label === 1).length;
    const negativeCount = records.length - positiveCount;

    const uniqueScores = [...new Set(records.map((r) => r.score))].sort((a, b) => b - a);
    const thresholds = [1.0001, ...uniqueScores, 0];

    const rocPoints = [];
    const prPoints = [];

    for (const thr of thresholds) {
        const cm = computeConfusionMatrix(records, Math.min(1, thr));
        const tpr = positiveCount === 0 ? 0 : cm.tp / positiveCount;
        const fpr = negativeCount === 0 ? 0 : cm.fp / negativeCount;
        const precision = cm.tp + cm.fp === 0 ? 1 : cm.tp / (cm.tp + cm.fp);

        rocPoints.push({
            threshold: thr > 1 ? 1 : thr,
            fpr,
            tpr,
            youdenJ: cm.youdenJ,
            f1: cm.f1,
            mcc: cm.mcc,
        });

        prPoints.push({
            threshold: thr > 1 ? 1 : thr,
            recall: tpr,
            precision,
            f1: cm.f1,
        });
    }

    const rocAuc =
        positiveCount === 0 || negativeCount === 0
            ? 0
            : computeTrapezoidalAuc(rocPoints, "fpr", "tpr");

    const prAuc =
        positiveCount === 0
            ? 0
            : computeTrapezoidalAuc(prPoints, "recall", "precision");

    return {
        positiveCount,
        negativeCount,
        rocPoints,
        prPoints,
        rocAuc,
        prAuc,
    };
}

export function findOptimalThresholds(records) {
    const { rocPoints } = computeCurvesAndAuc(records);
    let bestF1Point = rocPoints[0];
    let bestYoudenPoint = rocPoints[0];
    let bestMccPoint = rocPoints[0];

    for (const pt of rocPoints) {
        if (pt.f1 > bestF1Point.f1) bestF1Point = pt;
        if (pt.youdenJ > bestYoudenPoint.youdenJ) bestYoudenPoint = pt;
        if (pt.mcc > bestMccPoint.mcc) bestMccPoint = pt;
    }

    return {
        bestF1: { threshold: bestF1Point.threshold, f1: bestF1Point.f1 },
        bestYouden: { threshold: bestYoudenPoint.threshold, youdenJ: bestYoudenPoint.youdenJ },
        bestMcc: { threshold: bestMccPoint.threshold, mcc: bestMccPoint.mcc },
    };
}
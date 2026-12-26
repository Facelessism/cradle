import {
    PRESET_DATASETS,
    parseLabeledScores,
    serializeLabeledScores,
    computeConfusionMatrix,
    computeCurvesAndAuc,
    findOptimalThresholds,
} from "./metricsEngine.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
    }
    return el;
}

function renderCurveSvg(svg, options) {
    const { points, xKey, yKey, activeX, activeY, xLabel, yLabel, baselineLine } = options;
    svg.replaceChildren();

    const w = 360;
    const h = 280;
    const padL = 48;
    const padR = 20;
    const padT = 18;
    const padB = 42;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const mapX = (val) => padL + val * plotW;
    const mapY = (val) => padT + (1 - val) * plotH;

    for (let i = 0; i <= 4; i += 1) {
        const frac = i / 4;
        const gx = mapX(frac);
        const gy = mapY(frac);

        svg.appendChild(
            createSvgEl("line", {
                x1: gx,
                y1: padT,
                x2: gx,
                y2: padT + plotH,
                stroke: "rgba(148,163,184,0.18)",
                "stroke-width": 1,
            })
        );
        svg.appendChild(
            createSvgEl("line", {
                x1: padL,
                y1: gy,
                x2: padL + plotW,
                y2: gy,
                stroke: "rgba(148,163,184,0.18)",
                "stroke-width": 1,
            })
        );

        const xTick = createSvgEl("text", {
            x: gx,
            y: padT + plotH + 16,
            fill: "#94a3b8",
            "font-size": 10,
            "text-anchor": "middle",
        });
        xTick.textContent = frac.toFixed(2);
        svg.appendChild(xTick);

        const yTick = createSvgEl("text", {
            x: padL - 8,
            y: gy + 3,
            fill: "#94a3b8",
            "font-size": 10,
            "text-anchor": "end",
        });
        yTick.textContent = frac.toFixed(2);
        svg.appendChild(yTick);
    }

    if (baselineLine) {
        svg.appendChild(
            createSvgEl("line", {
                x1: mapX(baselineLine.x1),
                y1: mapY(baselineLine.y1),
                x2: mapX(baselineLine.x2),
                y2: mapY(baselineLine.y2),
                stroke: "rgba(148,163,184,0.45)",
                "stroke-width": 1.5,
                "stroke-dasharray": "5,5",
            })
        );
    }

    const sorted = points
        .slice()
        .sort((a, b) => (a[xKey] !== b[xKey] ? a[xKey] - b[xKey] : a[yKey] - b[yKey]));

    if (sorted.length > 0) {
        const lineCoords = sorted.map((p) => `${mapX(p[xKey]).toFixed(1)},${mapY(p[yKey]).toFixed(1)}`);
        const areaCoords = [
            `${mapX(sorted[0][xKey]).toFixed(1)},${mapY(0).toFixed(1)}`,
            ...lineCoords,
            `${mapX(sorted[sorted.length - 1][xKey]).toFixed(1)},${mapY(0).toFixed(1)}`,
        ];

        svg.appendChild(
            createSvgEl("polygon", {
                points: areaCoords.join(" "),
                fill: "rgba(56,189,248,0.16)",
            })
        );
        svg.appendChild(
            createSvgEl("polyline", {
                points: lineCoords.join(" "),
                fill: "none",
                stroke: "#38bdf8",
                "stroke-width": 2.4,
            })
        );
    }

    svg.appendChild(
        createSvgEl("circle", {
            cx: mapX(activeX),
            cy: mapY(activeY),
            r: 6,
            fill: "#f43f5e",
            stroke: "#ffffff",
            "stroke-width": 2,
        })
    );

    const xAxisTitle = createSvgEl("text", {
        x: padL + plotW / 2,
        y: h - 6,
        fill: "#94a3b8",
        "font-size": 11,
        "font-weight": 600,
        "text-anchor": "middle",
    });
    xAxisTitle.textContent = xLabel;
    svg.appendChild(xAxisTitle);

    const yAxisTitle = createSvgEl("text", {
        x: 14,
        y: padT + plotH / 2,
        fill: "#94a3b8",
        "font-size": 11,
        "font-weight": 600,
        "text-anchor": "middle",
        transform: `rotate(-90 14 ${padT + plotH / 2})`,
    });
    yAxisTitle.textContent = yLabel;
    svg.appendChild(yAxisTitle);
}

function init() {
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const thresholdRange = document.getElementById("threshold-range");
    const thresholdVal = document.getElementById("threshold-val");
    const snapF1Btn = document.getElementById("snap-f1-btn");
    const snapYoudenBtn = document.getElementById("snap-youden-btn");
    const snapMccBtn = document.getElementById("snap-mcc-btn");
    const rocSvg = document.getElementById("roc-svg");
    const prSvg = document.getElementById("pr-svg");
    const rocAucBadge = document.getElementById("roc-auc-badge");
    const prAucBadge = document.getElementById("pr-auc-badge");
    const cmTp = document.getElementById("cm-tp");
    const cmFp = document.getElementById("cm-fp");
    const cmTn = document.getElementById("cm-tn");
    const cmFn = document.getElementById("cm-fn");
    const metricsGrid = document.getElementById("metrics-grid");
    const datasetInput = document.getElementById("dataset-input");
    const datasetStatus = document.getElementById("dataset-status");

    if (!thresholdRange || !datasetInput || !rocSvg || !prSvg || !metricsGrid) return;

    let currentRecords = [];

    function evaluate() {
        try {
            currentRecords = parseLabeledScores(datasetInput.value);
            const thr = Number(thresholdRange.value);
            if (thresholdVal) thresholdVal.textContent = thr.toFixed(2);

            const cm = computeConfusionMatrix(currentRecords, thr);
            const curves = computeCurvesAndAuc(currentRecords);

            if (rocAucBadge) rocAucBadge.textContent = `ROC-AUC: ${curves.rocAuc.toFixed(3)}`;
            if (prAucBadge) prAucBadge.textContent = `PR-AUC: ${curves.prAuc.toFixed(3)}`;
            if (cmTp) cmTp.textContent = String(cm.tp);
            if (cmFp) cmFp.textContent = String(cm.fp);
            if (cmTn) cmTn.textContent = String(cm.tn);
            if (cmFn) cmFn.textContent = String(cm.fn);

            renderCurveSvg(rocSvg, {
                points: curves.rocPoints,
                xKey: "fpr",
                yKey: "tpr",
                activeX: cm.fpr,
                activeY: cm.recall,
                xLabel: "False Positive Rate (FPR)",
                yLabel: "True Positive Rate (Recall)",
                baselineLine: { x1: 0, y1: 0, x2: 1, y2: 1 },
            });

            const posRate =
                currentRecords.length > 0 ? curves.positiveCount / currentRecords.length : 0;
            renderCurveSvg(prSvg, {
                points: curves.prPoints,
                xKey: "recall",
                yKey: "precision",
                activeX: cm.recall,
                activeY: cm.precision,
                xLabel: "Recall (TPR)",
                yLabel: "Precision",
                baselineLine: { x1: 0, y1: posRate, x2: 1, y2: posRate },
            });

            metricsGrid.replaceChildren();
            const tiles = [
                ["Accuracy", `${(cm.accuracy * 100).toFixed(1)}%`],
                ["Precision", cm.precision.toFixed(3)],
                ["Recall (TPR)", cm.recall.toFixed(3)],
                ["Specificity", cm.specificity.toFixed(3)],
                ["F1 Score", cm.f1.toFixed(3)],
                ["MCC", cm.mcc.toFixed(3)],
                ["Youden J", cm.youdenJ.toFixed(3)],
                ["FPR", cm.fpr.toFixed(3)],
            ];
            for (const [label, val] of tiles) {
                const tile = document.createElement("div");
                tile.className = "metric-tile";
                const dt = document.createElement("dt");
                dt.textContent = label;
                const dd = document.createElement("dd");
                dd.textContent = val;
                tile.append(dt, dd);
                metricsGrid.appendChild(tile);
            }

            datasetStatus.classList.remove("is-error");
            datasetStatus.textContent = `Loaded ${currentRecords.length} samples (${curves.positiveCount} positive, ${curves.negativeCount} negative).`;
        } catch (err) {
            datasetStatus.classList.add("is-error");
            datasetStatus.textContent = err.message;
        }
    }

    function loadPreset(key) {
        const preset = PRESET_DATASETS[key];
        if (!preset) return;
        datasetInput.value = serializeLabeledScores(preset.records);
        thresholdRange.value = "0.50";
        evaluate();
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => loadPreset(btn.dataset.preset));
    });

    thresholdRange.addEventListener("input", evaluate);
    datasetInput.addEventListener("input", evaluate);

    snapF1Btn?.addEventListener("click", () => {
        if (!currentRecords.length) return;
        const opt = findOptimalThresholds(currentRecords);
        thresholdRange.value = opt.bestF1.threshold.toFixed(2);
        evaluate();
    });

    snapYoudenBtn?.addEventListener("click", () => {
        if (!currentRecords.length) return;
        const opt = findOptimalThresholds(currentRecords);
        thresholdRange.value = opt.bestYouden.threshold.toFixed(2);
        evaluate();
    });

    snapMccBtn?.addEventListener("click", () => {
        if (!currentRecords.length) return;
        const opt = findOptimalThresholds(currentRecords);
        thresholdRange.value = opt.bestMcc.threshold.toFixed(2);
        evaluate();
    });

    loadPreset("balanced");
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
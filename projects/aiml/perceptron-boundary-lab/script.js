import {
    MultiLayerPerceptron,
    generateSyntheticDataset,
} from "./mlpEngine.js";

function renderBoundary(canvas, mlp, dataset) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const gridRes = 46;
    const cellSize = size / gridRes;

    for (let gy = 0; gy < gridRes; gy += 1) {
        const ny = 1 - ((gy + 0.5) / gridRes) * 2;
        for (let gx = 0; gx < gridRes; gx += 1) {
            const nx = ((gx + 0.5) / gridRes) * 2 - 1;
            const prob = mlp.predict([nx, ny]);

            const r = Math.round(244 * (1 - prob) + 56 * prob);
            const g = Math.round(63 * (1 - prob) + 189 * prob);
            const b = Math.round(94 * (1 - prob) + 248 * prob);

            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.45)`;
            ctx.fillRect(gx * cellSize, gy * cellSize, cellSize + 0.6, cellSize + 0.6);
        }
    }

    ctx.strokeStyle = "rgba(248, 250, 252, 0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.moveTo(0, size / 2);
    ctx.lineTo(size, size / 2);
    ctx.stroke();

    for (const sample of dataset) {
        const px = ((sample.x[0] + 1) / 2) * size;
        const py = ((1 - sample.x[1]) / 2) * size;

        ctx.beginPath();
        ctx.arc(px, py, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = sample.label === 1 ? "#38bdf8" : "#f43f5e";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#05070d";
        ctx.stroke();
    }
}

function renderLossChart(canvas, history) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#060a14";
    ctx.fillRect(0, 0, w, h);

    if (history.length < 2) return;

    const maxLoss = Math.max(0.8, ...history);
    const pad = 16;
    const plotW = w - pad * 2;
    const plotH = h - pad * 2;

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();

    history.forEach((loss, idx) => {
        const x = pad + (idx / (history.length - 1)) * plotW;
        const y = pad + (1 - Math.min(1, loss / maxLoss)) * plotH;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });

    ctx.stroke();
}

function init() {
    const boundaryCanvas = document.getElementById("boundary-canvas");
    const lossCanvas = document.getElementById("loss-canvas");
    const trainToggleBtn = document.getElementById("train-toggle-btn");
    const stepEpochBtn = document.getElementById("step-epoch-btn");
    const resetNetBtn = document.getElementById("reset-net-btn");
    const datasetSelect = document.getElementById("dataset-select");
    const activationSelect = document.getElementById("activation-select");
    const hiddenRange = document.getElementById("hidden-units-range");
    const hiddenVal = document.getElementById("hidden-units-val");
    const lrRange = document.getElementById("lr-range");
    const lrVal = document.getElementById("lr-val");
    const l2Range = document.getElementById("l2-range");
    const l2Val = document.getElementById("l2-val");
    const seedInput = document.getElementById("seed-input");
    const telemetryBadge = document.getElementById("telemetry-badge");
    const archReadout = document.getElementById("arch-readout");
    const lossReadout = document.getElementById("loss-readout");
    const accReadout = document.getElementById("acc-readout");

    if (!boundaryCanvas || !lossCanvas || !trainToggleBtn) return;

    let dataset = generateSyntheticDataset(datasetSelect.value, 160, 101);
    let mlp = null;
    let lossHistory = [];
    let animId = null;

    function buildNetwork() {
        stopLoop();
        const hiddenWidth = Number(hiddenRange.value) || 8;
        const seed = Number(seedInput.value) || 42;
        const lr = Number(lrRange.value) || 0.08;
        const l2 = Number(l2Range.value) || 0;
        const activation = activationSelect.value;

        mlp = new MultiLayerPerceptron({
            layerSizes: [2, hiddenWidth, hiddenWidth, 1],
            activation,
            learningRate: lr,
            l2Lambda: l2,
            seed,
        });

        lossHistory = [];
        if (archReadout) {
            archReadout.textContent = `2 → ${hiddenWidth} → ${hiddenWidth} → 1 (${activation})`;
        }
        stepEpochs(1);
    }

    function stepEpochs(epochsCount) {
        let latest = null;
        for (let i = 0; i < epochsCount; i += 1) {
            latest = mlp.trainBatch(dataset, {
                learningRate: Number(lrRange.value),
                l2Lambda: Number(l2Range.value),
            });
            lossHistory.push(latest.loss);
            if (lossHistory.length > 300) {
                lossHistory.shift();
            }
        }

        if (latest) {
            const accPct = (latest.accuracy * 100).toFixed(1);
            if (telemetryBadge) {
                telemetryBadge.textContent = `Epoch ${latest.epoch} • Acc ${accPct}%`;
            }
            if (lossReadout) lossReadout.textContent = latest.loss.toFixed(4);
            if (accReadout) accReadout.textContent = `${accPct}%`;
        }

        renderBoundary(boundaryCanvas, mlp, dataset);
        renderLossChart(lossCanvas, lossHistory);
    }

    function stopLoop() {
        if (animId !== null) {
            cancelAnimationFrame(animId);
            animId = null;
        }
        trainToggleBtn.textContent = "Start Training";
    }

    function startLoop() {
        if (animId !== null) return;
        trainToggleBtn.textContent = "Pause Training";

        function tick() {
            stepEpochs(4);
            animId = requestAnimationFrame(tick);
        }

        animId = requestAnimationFrame(tick);
    }

    trainToggleBtn.addEventListener("click", () => {
        if (animId !== null) stopLoop();
        else startLoop();
    });

    stepEpochBtn?.addEventListener("click", () => {
        stopLoop();
        stepEpochs(10);
    });

    resetNetBtn?.addEventListener("click", buildNetwork);

    datasetSelect.addEventListener("change", () => {
        dataset = generateSyntheticDataset(datasetSelect.value, 160, 101);
        buildNetwork();
    });

    activationSelect.addEventListener("change", buildNetwork);

    hiddenRange.addEventListener("input", () => {
        if (hiddenVal) hiddenVal.textContent = hiddenRange.value;
        buildNetwork();
    });

    lrRange.addEventListener("input", () => {
        if (lrVal) lrVal.textContent = Number(lrRange.value).toFixed(3);
    });

    l2Range.addEventListener("input", () => {
        if (l2Val) l2Val.textContent = Number(l2Range.value).toFixed(3);
    });

    seedInput.addEventListener("change", buildNetwork);

    boundaryCanvas.addEventListener("click", (e) => {
        const rect = boundaryCanvas.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
        dataset.push({
            x: [Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny))],
            label: e.shiftKey ? 1 : 0,
        });
        renderBoundary(boundaryCanvas, mlp, dataset);
    });

    buildNetwork();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
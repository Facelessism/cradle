import {
    PRESET_CORPORA,
    buildMarkovModel,
    generateMarkovSequence,
} from "./markovEngine.js";

function renderTable(container, headers, rows) {
    container.replaceChildren();
    if (!rows.length) return;

    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const headTr = document.createElement("tr");
    for (const h of headers) {
        const th = document.createElement("th");
        th.textContent = h;
        headTr.appendChild(th);
    }
    thead.appendChild(headTr);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const rowValues of rows) {
        const tr = document.createElement("tr");
        for (const val of rowValues) {
            const td = document.createElement("td");
            td.textContent = String(val);
            tr.appendChild(td);
        }
        tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    container.appendChild(table);
}

function init() {
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const modeSelect = document.getElementById("mode-select");
    const orderRange = document.getElementById("order-range");
    const orderVal = document.getElementById("order-val");
    const lengthInput = document.getElementById("length-input");
    const seedInput = document.getElementById("seed-input");
    const corpusInput = document.getElementById("corpus-input");
    const modelBadge = document.getElementById("model-badge");
    const statusBanner = document.getElementById("status-banner");
    const matrixWrap = document.getElementById("matrix-wrap");
    const outputBox = document.getElementById("output-box");
    const traceWrap = document.getElementById("trace-wrap");
    const resampleBtn = document.getElementById("resample-btn");
    const generateBtn = document.getElementById("generate-btn");

    if (!corpusInput || !outputBox || !matrixWrap || !traceWrap) return;

    function runPipeline() {
        try {
            const mode = modeSelect?.value || "word";
            const order = Number(orderRange?.value ?? 2);
            const length = Number(lengthInput?.value ?? 32);
            const seed = Number(seedInput?.value ?? 42);

            if (orderVal) orderVal.textContent = String(order);

            const model = buildMarkovModel(corpusInput.value, { mode, order });
            const generated = generateMarkovSequence(model, { length, seed });

            if (modelBadge) {
                modelBadge.textContent = `${model.stateCount} states • ${model.tokenCount} tokens`;
            }

            statusBanner.classList.remove("is-error");
            statusBanner.textContent = `Trained order-${model.order} ${model.mode} Markov chain (${model.stateCount} unique state rows).`;

            outputBox.textContent = generated.text;

            const matrixRows = model.states.slice(0, 20).map((stateKey) => {
                const entry = model.transitionTable.get(stateKey);
                const distSummary = entry.transitions
                    .slice(0, 4)
                    .map((t) => `${t.token} (${(t.probability * 100).toFixed(0)}%)`)
                    .join(", ");
                return [stateKey, entry.totalCount, distSummary];
            });
            renderTable(matrixWrap, ["State (k-gram)", "Count", "Next-Token Distribution"], matrixRows);

            const traceRows = generated.trace.slice(0, 25).map((stepItem) => [
                stepItem.step,
                stepItem.fromState,
                stepItem.chosenToken,
                `${(stepItem.probability * 100).toFixed(1)}%`,
            ]);
            renderTable(traceWrap, ["#", "From State", "Sampled", "P(next|state)"], traceRows);
        } catch (err) {
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
            outputBox.textContent = "";
            matrixWrap.replaceChildren();
            traceWrap.replaceChildren();
        }
    }

    function loadPreset(key) {
        const preset = PRESET_CORPORA[key];
        if (!preset) return;
        if (modeSelect) modeSelect.value = preset.mode;
        if (orderRange) orderRange.value = String(preset.order);
        corpusInput.value = preset.text;
        runPipeline();
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => loadPreset(btn.dataset.preset));
    });

    [modeSelect, orderRange, lengthInput, seedInput, corpusInput].forEach((el) => {
        el?.addEventListener("input", runPipeline);
        el?.addEventListener("change", runPipeline);
    });

    generateBtn?.addEventListener("click", runPipeline);

    resampleBtn?.addEventListener("click", () => {
        if (seedInput) {
            seedInput.value = String(Math.floor(Math.random() * 90000) + 100);
        }
        runPipeline();
    });

    loadPreset("engineering");
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
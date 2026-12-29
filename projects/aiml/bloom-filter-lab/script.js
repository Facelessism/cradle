import {
    PRESET_SETS,
    BloomFilter,
    solveOptimalParameters,
} from "./bloomEngine.js";

function init() {
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const mRange = document.getElementById("m-range");
    const mVal = document.getElementById("m-val");
    const kRange = document.getElementById("k-range");
    const kVal = document.getElementById("k-val");
    const statSaturation = document.getElementById("stat-saturation");
    const statN = document.getElementById("stat-n");
    const statTheoFpr = document.getElementById("stat-theo-fpr");
    const statEmpFpr = document.getElementById("stat-emp-fpr");
    const byteBadge = document.getElementById("byte-badge");
    const bitGrid = document.getElementById("bit-grid");
    const addForm = document.getElementById("add-form");
    const addInput = document.getElementById("add-input");
    const queryForm = document.getElementById("query-form");
    const queryInput = document.getElementById("query-input");
    const queryVerdict = document.getElementById("query-verdict");
    const itemsTags = document.getElementById("items-tags");
    const solverN = document.getElementById("solver-n");
    const solverP = document.getElementById("solver-p");
    const applySolverBtn = document.getElementById("apply-solver-btn");
    const solverOutput = document.getElementById("solver-output");

    if (!bitGrid || !mRange || !kRange || !queryVerdict || !itemsTags) return;

    let items = [...PRESET_SETS.domains.items];
    let activeQuery = PRESET_SETS.domains.probeQuery;
    let filter = new BloomFilter(PRESET_SETS.domains.m, PRESET_SETS.domains.k);

    function rebuildAndRender() {
        const m = Number(mRange.value);
        const k = Number(kRange.value);
        if (mVal) mVal.textContent = String(m);
        if (kVal) kVal.textContent = String(k);

        filter = new BloomFilter(m, k);
        for (const item of items) {
            filter.add(item);
        }

        const stats = filter.getStats();
        const emp = filter.estimateEmpiricalFpr(500);

        if (statSaturation) {
            statSaturation.textContent = `${stats.setBits} / ${stats.m} (${(
                stats.fillRatio * 100
            ).toFixed(1)}%)`;
        }
        if (statN) statN.textContent = String(stats.n);
        if (statTheoFpr) statTheoFpr.textContent = `${(stats.theoreticalFpr * 100).toFixed(2)}%`;
        if (statEmpFpr) statEmpFpr.textContent = `${(emp.empiricalFpr * 100).toFixed(2)}%`;
        if (byteBadge) byteBadge.textContent = `${stats.byteSize} bytes`;

        const queryResult = activeQuery ? filter.has(activeQuery) : null;
        const probePosSet = new Set(queryResult ? queryResult.positions : []);

        bitGrid.replaceChildren();
        const bits = filter.getBitArray();
        for (let i = 0; i < bits.length; i += 1) {
            const cell = document.createElement("div");
            cell.className = "bit-cell";
            if (bits[i] === 1) cell.classList.add("is-on");
            if (probePosSet.has(i)) {
                cell.classList.add(bits[i] === 1 ? "is-probe-hit" : "is-probe-miss");
            }
            cell.title = `Bit #${i}: ${bits[i]}`;
            cell.textContent = bits[i] === 1 ? "1" : "0";
            bitGrid.appendChild(cell);
        }

        queryVerdict.classList.remove("is-present", "is-fp");
        if (!queryResult) {
            queryVerdict.textContent = "Enter a query string to inspect its hash bit positions.";
        } else if (queryResult.isFalsePositive) {
            queryVerdict.classList.add("is-fp");
            queryVerdict.textContent = `FALSE POSITIVE: "${queryResult.key}" is NOT in the set, but all bits [${queryResult.positions.join(
                ", "
            )}] are 1!`;
        } else if (queryResult.mightContain) {
            queryVerdict.classList.add("is-present");
            queryVerdict.textContent = `PROBABLY PRESENT (True Positive): "${queryResult.key}" hit bits [${queryResult.positions.join(
                ", "
            )}].`;
        } else {
            queryVerdict.textContent = `DEFINITELY NOT PRESENT: "${queryResult.key}" checked bits [${queryResult.positions.join(
                ", "
            )}].`;
        }

        itemsTags.replaceChildren();
        for (const item of items) {
            const tag = document.createElement("span");
            tag.className = "item-tag";
            tag.textContent = item;
            itemsTags.appendChild(tag);
        }

        renderSolver();
    }

    function renderSolver() {
        if (!solverN || !solverP || !solverOutput) return;
        const sol = solveOptimalParameters(Number(solverN.value), Number(solverP.value));
        solverOutput.textContent = `Optimal: m = ${sol.m} bits (${Math.ceil(
            sol.m / 8
        )} B), k = ${sol.k} hashes • ${sol.bitsPerElement.toFixed(1)} bits/item`;
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_SETS[btn.dataset.preset];
            if (!preset) return;
            items = [...preset.items];
            mRange.value = String(preset.m);
            kRange.value = String(preset.k);
            activeQuery = preset.probeQuery;
            if (queryInput) queryInput.value = activeQuery;
            rebuildAndRender();
        });
    });

    mRange.addEventListener("input", rebuildAndRender);
    kRange.addEventListener("input", rebuildAndRender);

    addForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = (addInput?.value || "").trim();
        if (!val) return;
        if (!items.includes(val)) {
            items.push(val);
        }
        activeQuery = val;
        if (queryInput) queryInput.value = val;
        if (addInput) addInput.value = "";
        rebuildAndRender();
    });

    queryForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        activeQuery = (queryInput?.value || "").trim();
        rebuildAndRender();
    });

    solverN?.addEventListener("input", renderSolver);
    solverP?.addEventListener("input", renderSolver);

    applySolverBtn?.addEventListener("click", () => {
        const sol = solveOptimalParameters(Number(solverN?.value), Number(solverP?.value));
        const clampedM = Math.max(16, Math.min(512, Math.round(sol.m / 8) * 8));
        const clampedK = Math.max(1, Math.min(10, sol.k));
        mRange.value = String(clampedM);
        kRange.value = String(clampedK);
        rebuildAndRender();
    });

    if (queryInput) queryInput.value = activeQuery;
    rebuildAndRender();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
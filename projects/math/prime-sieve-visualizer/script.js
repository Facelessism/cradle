import {
    buildSieveSteps,
    primeFactorize,
    eulerTotient,
    gcd,
    lcm,
    isPrimeMillerRabin,
} from "./numberTheory.js";

function renderMetricsList(dlEl, rows) {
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
    const limitRange = document.getElementById("limit-range");
    const limitValue = document.getElementById("limit-value");
    const playBtn = document.getElementById("play-btn");
    const prevBtn = document.getElementById("prev-step-btn");
    const nextBtn = document.getElementById("next-step-btn");
    const completeBtn = document.getElementById("complete-btn");
    const resetBtn = document.getElementById("reset-btn");
    const statusEl = document.getElementById("step-status");
    const gridEl = document.getElementById("sieve-grid");
    const factorInput = document.getElementById("factor-input");
    const factorMetrics = document.getElementById("factor-metrics");
    const gcdAInput = document.getElementById("gcd-a");
    const gcdBInput = document.getElementById("gcd-b");
    const gcdMetrics = document.getElementById("gcd-metrics");

    if (!limitRange || !gridEl || !statusEl || !factorInput || !factorMetrics) return;

    let snapshots = [];
    let currentStep = 0;
    let timerId = null;

    function stopAutoPlay() {
        if (timerId !== null) {
            clearInterval(timerId);
            timerId = null;
        }
        if (playBtn) playBtn.textContent = "Auto Play";
    }

    function updateFactorizationPanel() {
        const raw = Math.floor(Number(factorInput.value));
        if (!Number.isInteger(raw) || raw < 1 || raw > 1e12) {
            renderMetricsList(factorMetrics, [
                ["Error", "Enter an integer between 1 and 1,000,000,000,000."],
            ]);
            return;
        }

        const fact = primeFactorize(raw);
        const phi = eulerTotient(raw);
        const mrPrime = isPrimeMillerRabin(raw);

        renderMetricsList(factorMetrics, [
            ["Canonical Factorization", fact.canonical],
            ["Classification", raw === 1 ? "Unit (1)" : mrPrime ? "Prime" : "Composite"],
            ["Euler's Totient φ(n)", `${phi} (coprime integers ≤ ${raw})`],
            ["Total Positive Divisors τ(n)", String(fact.divisorCount)],
        ]);
    }

    function updateGcdPanel() {
        if (!gcdAInput || !gcdBInput || !gcdMetrics) return;
        const a = Math.floor(Number(gcdAInput.value));
        const b = Math.floor(Number(gcdBInput.value));
        if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1) {
            renderMetricsList(gcdMetrics, [["Error", "Enter positive integers for a and b."]]);
            return;
        }

        const greatest = gcd(a, b);
        const least = lcm(a, b);
        renderMetricsList(gcdMetrics, [
            [`gcd(${a}, ${b})`, String(greatest)],
            [`lcm(${a}, ${b})`, String(least)],
            ["Coprime", greatest === 1 ? "Yes (gcd = 1)" : "No"],
        ]);
    }

    function renderStep(stepIndex) {
        if (!snapshots.length) return;
        currentStep = Math.max(0, Math.min(snapshots.length - 1, stepIndex));
        const snap = snapshots[currentStep];
        const eliminatedSet = new Set(snap.eliminatedInStep);

        statusEl.textContent = `Step ${currentStep + 1} of ${snapshots.length}: ${snap.description}`;
        prevBtn.disabled = currentStep <= 0;
        nextBtn.disabled = currentStep >= snapshots.length - 1;

        gridEl.replaceChildren();
        for (let n = 1; n < snap.states.length; n += 1) {
            const state = snap.states[n];
            const cell = document.createElement("button");
            cell.type = "button";
            cell.className = "num-cell";
            cell.textContent = String(n);

            if (n === snap.currentPrime) {
                cell.classList.add("is-prime", "is-current-prime");
            } else if (eliminatedSet.has(n)) {
                cell.classList.add("is-eliminated-now");
            } else if (state === "prime") {
                cell.classList.add("is-prime");
            } else if (state === "composite") {
                cell.classList.add("is-composite");
            } else if (state === "non-prime") {
                cell.classList.add("is-non-prime");
            }

            const divisor = snap.eliminatedBy[n];
            cell.title = divisor
                ? `${n} — eliminated by prime factor ${divisor}`
                : `${n} — click to factorize`;

            cell.addEventListener("click", () => {
                factorInput.value = String(n);
                updateFactorizationPanel();
            });

            gridEl.appendChild(cell);
        }
    }

    function rebuildSieve() {
        stopAutoPlay();
        const limit = Number(limitRange.value) || 100;
        if (limitValue) limitValue.textContent = String(limit);
        snapshots = buildSieveSteps(limit);
        renderStep(0);
    }

    playBtn?.addEventListener("click", () => {
        if (timerId !== null) {
            stopAutoPlay();
            return;
        }
        if (currentStep >= snapshots.length - 1) {
            currentStep = 0;
        }
        playBtn.textContent = "Pause";
        timerId = setInterval(() => {
            if (currentStep >= snapshots.length - 1) {
                stopAutoPlay();
                return;
            }
            renderStep(currentStep + 1);
        }, 650);
    });

    prevBtn?.addEventListener("click", () => {
        stopAutoPlay();
        renderStep(currentStep - 1);
    });

    nextBtn?.addEventListener("click", () => {
        stopAutoPlay();
        renderStep(currentStep + 1);
    });

    completeBtn?.addEventListener("click", () => {
        stopAutoPlay();
        renderStep(snapshots.length - 1);
    });

    resetBtn?.addEventListener("click", () => {
        stopAutoPlay();
        renderStep(0);
    });

    limitRange.addEventListener("input", rebuildSieve);
    factorInput.addEventListener("input", updateFactorizationPanel);
    gcdAInput?.addEventListener("input", updateGcdPanel);
    gcdBInput?.addEventListener("input", updateGcdPanel);

    rebuildSieve();
    updateFactorizationPanel();
    updateGcdPanel();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
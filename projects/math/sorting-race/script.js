import {
    ALGORITHMS,
    createDataset,
    runSortingTrace,
} from "./sortAlgorithms.js";

function init() {
    const distSelect = document.getElementById("dist-select");
    const sizeRange = document.getElementById("size-range");
    const sizeVal = document.getElementById("size-val");
    const speedRange = document.getElementById("speed-range");
    const speedVal = document.getElementById("speed-val");
    const startBtn = document.getElementById("start-btn");
    const resetBtn = document.getElementById("reset-btn");
    const statusBanner = document.getElementById("status-banner");
    const lanesGrid = document.getElementById("lanes-grid");

    if (!lanesGrid || !distSelect || !sizeRange || !speedRange || !startBtn) return;

    let seed = 1337;
    let baseData = [];
    let lanes = [];
    let animFrame = null;
    let running = false;
    let firstWinner = null;

    function stopRace() {
        running = false;
        if (animFrame !== null) {
            cancelAnimationFrame(animFrame);
            animFrame = null;
        }
        startBtn.textContent = "Start Race";
    }

    function renderLaneBars(lane, highlightIndices = [], highlightClass = "") {
        const maxVal = Math.max(1, baseData.length);
        const activeSet = new Set(highlightIndices);
        lane.bars.forEach((barEl, idx) => {
            const val = lane.values[idx];
            barEl.style.height = `${Math.max(4, (val / maxVal) * 100)}%`;
            barEl.className = "bar";
            if (lane.done) {
                barEl.classList.add("is-done");
            } else if (activeSet.has(idx) && highlightClass) {
                barEl.classList.add(highlightClass);
            }
        });
    }

    function buildLanes() {
        stopRace();
        firstWinner = null;
        const size = Number(sizeRange.value) || 28;
        const dist = distSelect.value || "random";
        if (sizeVal) sizeVal.textContent = String(size);
        if (speedVal) speedVal.textContent = `${speedRange.value}x`;

        baseData = createDataset(size, dist, seed);
        lanesGrid.replaceChildren();

        lanes = ALGORITHMS.map((algo) => {
            const trace = runSortingTrace(algo.id, baseData);
            const card = document.createElement("article");
            card.className = "lane-card";

            const head = document.createElement("div");
            head.className = "lane-head";
            const title = document.createElement("h2");
            title.textContent = algo.name;
            const badge = document.createElement("span");
            badge.className = "lane-badge";
            badge.textContent = algo.complexity;
            head.append(title, badge);

            const stage = document.createElement("div");
            stage.className = "bars-stage";
            const bars = baseData.map(() => {
                const b = document.createElement("div");
                b.className = "bar";
                stage.appendChild(b);
                return b;
            });

            const stats = document.createElement("div");
            stats.className = "lane-stats";
            const compEl = document.createElement("span");
            compEl.innerHTML = 'Comparisons: <strong>0</strong>';
            const swapEl = document.createElement("span");
            swapEl.innerHTML = 'Swaps/Writes: <strong>0</strong>';
            stats.append(compEl, swapEl);

            card.append(head, stage, stats);
            lanesGrid.appendChild(card);

            const lane = {
                ...algo,
                card,
                badge,
                bars,
                compStrong: compEl.querySelector("strong"),
                swapStrong: swapEl.querySelector("strong"),
                values: baseData.slice(),
                trace,
                stepIdx: 0,
                done: false,
            };
            renderLaneBars(lane);
            return lane;
        });
    }

    function stepFrame() {
        if (!running) return;
        const stepsPerFrame = Math.max(1, Number(speedRange.value) || 2);
        let anyActive = false;

        for (const lane of lanes) {
            if (lane.done) continue;
            anyActive = true;

            let lastStep = null;
            for (let s = 0; s < stepsPerFrame; s += 1) {
                if (lane.stepIdx >= lane.trace.steps.length) {
                    lane.done = true;
                    lane.values = lane.trace.sorted.slice();
                    if (!firstWinner) {
                        firstWinner = lane.name;
                        lane.card.classList.add("is-winner");
                        lane.badge.textContent = "1st Place!";
                    } else {
                        lane.badge.textContent = "Done";
                    }
                    break;
                }

                lastStep = lane.trace.steps[lane.stepIdx++];
                if (lastStep.type === "swap") {
                    lane.values[lastStep.indices[0]] = lastStep.values[0];
                    lane.values[lastStep.indices[1]] = lastStep.values[1];
                } else if (lastStep.type === "write") {
                    lane.values[lastStep.indices[0]] = lastStep.values[0];
                }
                lane.compStrong.textContent = String(lastStep.comparisons);
                lane.swapStrong.textContent = String(lastStep.swaps);
            }

            if (lane.done) {
                lane.compStrong.textContent = String(lane.trace.comparisons);
                lane.swapStrong.textContent = String(lane.trace.swaps);
                renderLaneBars(lane);
            } else if (lastStep) {
                const cls = lastStep.type === "compare" ? "is-compare" : "is-write";
                renderLaneBars(lane, lastStep.indices, cls);
            }
        }

        if (anyActive) {
            animFrame = requestAnimationFrame(stepFrame);
        } else {
            stopRace();
            statusBanner.textContent = `Race finished! First to complete: ${firstWinner}.`;
        }
    }

    startBtn.addEventListener("click", () => {
        if (running) {
            stopRace();
            return;
        }
        if (lanes.every((l) => l.done)) {
            buildLanes();
        }
        running = true;
        startBtn.textContent = "Pause";
        statusBanner.textContent = "Racing Bubble, Insertion, Merge, and Quick Sort...";
        animFrame = requestAnimationFrame(stepFrame);
    });

    resetBtn?.addEventListener("click", () => {
        seed = (seed + 7919) >>> 0;
        buildLanes();
        statusBanner.textContent = "Generated new dataset. Click Start Race to compare.";
    });

    distSelect.addEventListener("change", buildLanes);
    sizeRange.addEventListener("input", buildLanes);
    speedRange.addEventListener("input", () => {
        if (speedVal) speedVal.textContent = `${speedRange.value}x`;
    });

    buildLanes();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
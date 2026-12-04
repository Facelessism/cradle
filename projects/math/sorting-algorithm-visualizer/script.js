import {
    ALGORITHM_META,
    buildFrameTimeline,
    generatePresetArray,
} from "./algorithms.js";

function createAudioPlayer() {
    let ctx = null;

    function playValueTone(value) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        if (!ctx) {
            ctx = new AudioCtx();
        }
        if (ctx.state === "suspended") {
            ctx.resume().catch(() => { });
        }

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = 180 + value * 6.5;

        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.045);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
    }

    return { playValueTone };
}

function init() {
    const algoSelect = document.getElementById("algorithm-select");
    const distSelect = document.getElementById("distribution-select");
    const sizeRange = document.getElementById("size-range");
    const sizeValue = document.getElementById("size-value");
    const speedRange = document.getElementById("speed-range");
    const speedValue = document.getElementById("speed-value");
    const playPauseBtn = document.getElementById("play-pause-btn");
    const stepBackBtn = document.getElementById("step-back-btn");
    const stepForwardBtn = document.getElementById("step-forward-btn");
    const resetBtn = document.getElementById("reset-btn");
    const newArrayBtn = document.getElementById("new-array-btn");
    const soundToggle = document.getElementById("sound-toggle");
    const frameScrubber = document.getElementById("frame-scrubber");
    const frameCounter = document.getElementById("frame-counter");
    const comparisonsEl = document.getElementById("metric-comparisons");
    const swapsEl = document.getElementById("metric-swaps");
    const timeEl = document.getElementById("metric-time");
    const spaceEl = document.getElementById("metric-space");
    const stageEl = document.getElementById("bars-stage");

    if (!algoSelect || !stageEl || !playPauseBtn) return;

    const audio = createAudioPlayer();
    let baseArray = generatePresetArray(Number(sizeRange.value), distSelect.value);
    let frames = [];
    let frameIndex = 0;
    let timerId = null;

    function stopPlayback() {
        if (timerId !== null) {
            clearInterval(timerId);
            timerId = null;
        }
        playPauseBtn.textContent = "Play";
    }

    function renderFrame(index, emitAudio = false) {
        if (frames.length === 0) return;
        frameIndex = Math.max(0, Math.min(frames.length - 1, index));
        const frame = frames[frameIndex];

        const comparingSet = new Set(frame.comparing);
        const swappingSet = new Set(frame.swapping);
        const sortedSet = new Set(frame.sorted);

        stageEl.replaceChildren();
        for (let i = 0; i < frame.array.length; i += 1) {
            const val = frame.array[i];
            const bar = document.createElement("div");
            bar.className = "array-bar";
            bar.style.height = `${val}%`;
            bar.title = `Index ${i}: ${val}`;

            if (swappingSet.has(i)) {
                bar.classList.add("is-swapping");
            } else if (comparingSet.has(i)) {
                bar.classList.add("is-comparing");
            } else if (sortedSet.has(i)) {
                bar.classList.add("is-sorted");
            }

            stageEl.appendChild(bar);
        }

        comparisonsEl.textContent = String(frame.comparisons);
        swapsEl.textContent = String(frame.swaps);
        frameScrubber.max = String(frames.length - 1);
        frameScrubber.value = String(frameIndex);
        frameCounter.textContent = `${frameIndex + 1} / ${frames.length}`;

        stepBackBtn.disabled = frameIndex <= 0;
        stepForwardBtn.disabled = frameIndex >= frames.length - 1;

        if (emitAudio && soundToggle?.checked) {
            const activeIdx =
                frame.swapping[0] !== undefined ? frame.swapping[0] : frame.comparing[0];
            if (activeIdx !== undefined && frame.array[activeIdx] !== undefined) {
                audio.playValueTone(frame.array[activeIdx]);
            }
        }
    }

    function rebuildTimeline() {
        stopPlayback();
        const algoId = algoSelect.value;
        const meta = ALGORITHM_META[algoId];
        if (meta) {
            timeEl.textContent = meta.timeComplexity;
            spaceEl.textContent = meta.spaceComplexity;
        }
        frames = buildFrameTimeline(algoId, baseArray);
        renderFrame(0, false);
    }

    function startPlayback() {
        if (frameIndex >= frames.length - 1) {
            frameIndex = 0;
        }
        stopPlayback();
        playPauseBtn.textContent = "Pause";
        const delayMs = Number(speedRange.value) || 60;

        timerId = setInterval(() => {
            if (frameIndex >= frames.length - 1) {
                stopPlayback();
                return;
            }
            renderFrame(frameIndex + 1, true);
        }, delayMs);
    }

    playPauseBtn.addEventListener("click", () => {
        if (timerId !== null) {
            stopPlayback();
        } else {
            startPlayback();
        }
    });

    stepBackBtn.addEventListener("click", () => {
        stopPlayback();
        renderFrame(frameIndex - 1, true);
    });

    stepForwardBtn.addEventListener("click", () => {
        stopPlayback();
        renderFrame(frameIndex + 1, true);
    });

    resetBtn.addEventListener("click", () => {
        stopPlayback();
        renderFrame(0, false);
    });

    newArrayBtn.addEventListener("click", () => {
        baseArray = generatePresetArray(Number(sizeRange.value), distSelect.value);
        rebuildTimeline();
    });

    algoSelect.addEventListener("change", rebuildTimeline);

    distSelect.addEventListener("change", () => {
        baseArray = generatePresetArray(Number(sizeRange.value), distSelect.value);
        rebuildTimeline();
    });

    sizeRange.addEventListener("input", () => {
        sizeValue.textContent = sizeRange.value;
        baseArray = generatePresetArray(Number(sizeRange.value), distSelect.value);
        rebuildTimeline();
    });

    speedRange.addEventListener("input", () => {
        speedValue.textContent = `${speedRange.value} ms`;
        if (timerId !== null) {
            startPlayback();
        }
    });

    frameScrubber.addEventListener("input", () => {
        stopPlayback();
        renderFrame(Number(frameScrubber.value), false);
    });

    rebuildTimeline();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
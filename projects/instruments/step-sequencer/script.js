import {
    STEPS_COUNT,
    DEFAULT_TRACKS,
    PRESET_PATTERNS,
    createEmptyPattern,
    clonePattern,
    computeStepDelayMs,
    createDrumSynth,
} from "./audioSynth.js";

function init() {
    const playStopBtn = document.getElementById("play-stop-btn");
    const clearBtn = document.getElementById("clear-btn");
    const stepBadge = document.getElementById("step-badge");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const bpmRange = document.getElementById("bpm-range");
    const bpmVal = document.getElementById("bpm-val");
    const swingRange = document.getElementById("swing-range");
    const swingVal = document.getElementById("swing-val");
    const matrixEl = document.getElementById("sequencer-matrix");

    if (!playStopBtn || !matrixEl) return;

    let audioCtx = null;
    let synth = null;
    let pattern = clonePattern(PRESET_PATTERNS.fourOnFloor.tracks);
    let bpm = PRESET_PATTERNS.fourOnFloor.bpm;
    let swing = PRESET_PATTERNS.fourOnFloor.swing;
    let isPlaying = false;
    let currentStep = -1;
    let stepTimer = null;

    function ensureAudio() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!audioCtx) {
            audioCtx = new AudioCtx();
            synth = createDrumSynth(audioCtx);
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => { });
        }
        return synth;
    }

    function renderMatrix() {
        matrixEl.replaceChildren();

        const numRow = document.createElement("div");
        numRow.className = "step-numbers-row";
        const spacer = document.createElement("div");
        numRow.appendChild(spacer);

        for (let s = 0; s < STEPS_COUNT; s += 1) {
            const n = document.createElement("div");
            n.className = `step-num${s === currentStep ? " is-current" : ""}`;
            n.textContent = String(s + 1);
            numRow.appendChild(n);
        }
        matrixEl.appendChild(numRow);

        for (const track of DEFAULT_TRACKS) {
            const row = document.createElement("div");
            row.className = "track-row";

            const label = document.createElement("div");
            label.className = "track-label";
            const dot = document.createElement("span");
            dot.className = "track-dot";
            dot.style.backgroundColor = track.color;
            label.append(dot, document.createTextNode(track.name));
            row.appendChild(label);

            for (let s = 0; s < STEPS_COUNT; s += 1) {
                const active = pattern[track.id][s] === 1;
                const pad = document.createElement("button");
                pad.type = "button";
                pad.className = "step-pad";
                if (s % 4 === 0) pad.classList.add("is-beat-start");
                if (active) {
                    pad.classList.add("is-active");
                    pad.style.backgroundColor = track.color;
                }
                if (s === currentStep) pad.classList.add("is-current");

                pad.setAttribute(
                    "aria-label",
                    `${track.name} step ${s + 1} ${active ? "active" : "inactive"}`
                );
                pad.setAttribute("aria-pressed", String(active));

                pad.addEventListener("click", () => {
                    pattern[track.id][s] = pattern[track.id][s] === 1 ? 0 : 1;
                    if (pattern[track.id][s] === 1) {
                        const sInstance = ensureAudio();
                        if (sInstance && audioCtx) {
                            sInstance.triggerTrack(track.id, s, audioCtx.currentTime);
                        }
                    }
                    renderMatrix();
                });

                row.appendChild(pad);
            }

            matrixEl.appendChild(row);
        }
    }

    function updateReadouts() {
        if (bpmVal) bpmVal.textContent = `${bpm} BPM`;
        if (swingVal) swingVal.textContent = `${swing}%`;
        if (bpmRange) bpmRange.value = String(bpm);
        if (swingRange) swingRange.value = String(swing);
        if (stepBadge) {
            stepBadge.textContent =
                currentStep >= 0 ? `Step: ${currentStep + 1} / ${STEPS_COUNT}` : "Step: — / 16";
        }
    }

    function tick() {
        if (!isPlaying) return;
        currentStep = (currentStep + 1) % STEPS_COUNT;
        const sInstance = ensureAudio();
        if (sInstance && audioCtx) {
            const now = audioCtx.currentTime;
            for (const track of DEFAULT_TRACKS) {
                if (pattern[track.id][currentStep] === 1) {
                    sInstance.triggerTrack(track.id, currentStep, now);
                }
            }
        }
        updateReadouts();
        renderMatrix();

        const delayMs = computeStepDelayMs(bpm, currentStep, swing);
        stepTimer = setTimeout(tick, delayMs);
    }

    function stopPlayback() {
        isPlaying = false;
        if (stepTimer !== null) {
            clearTimeout(stepTimer);
            stepTimer = null;
        }
        currentStep = -1;
        playStopBtn.textContent = "Play";
        updateReadouts();
        renderMatrix();
    }

    playStopBtn.addEventListener("click", () => {
        if (isPlaying) {
            stopPlayback();
        } else {
            ensureAudio();
            isPlaying = true;
            currentStep = -1;
            playStopBtn.textContent = "Stop";
            tick();
        }
    });

    clearBtn?.addEventListener("click", () => {
        pattern = createEmptyPattern();
        renderMatrix();
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_PATTERNS[btn.dataset.preset];
            if (!preset) return;
            pattern = clonePattern(preset.tracks);
            bpm = preset.bpm;
            swing = preset.swing;
            updateReadouts();
            renderMatrix();
        });
    });

    bpmRange?.addEventListener("input", () => {
        bpm = Number(bpmRange.value) || 124;
        updateReadouts();
    });

    swingRange?.addEventListener("input", () => {
        swing = Number(swingRange.value) || 0;
        updateReadouts();
    });

    updateReadouts();
    renderMatrix();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
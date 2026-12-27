import {
    PRESET_RHYTHMS,
    buildTrackPattern,
    computeStepDurationSeconds,
    computeSwingOffsetSeconds,
    formatEuclideanNotation,
    createDrumSynthesizer,
} from "./rhythmEngine.js";

function init() {
    const playBtn = document.getElementById("play-btn");
    const stopBtn = document.getElementById("stop-btn");
    const bpmRange = document.getElementById("bpm-range");
    const bpmVal = document.getElementById("bpm-val");
    const swingRange = document.getElementById("swing-range");
    const swingVal = document.getElementById("swing-val");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const tracksContainer = document.getElementById("tracks-container");

    if (!tracksContainer || !playBtn || !stopBtn) return;

    let audioCtx = null;
    let synth = null;
    let isPlaying = false;
    let stepCounter = 0;
    let schedulerTimer = null;

    let state = {
        bpm: PRESET_RHYTHMS.tresillo.bpm,
        swing: PRESET_RHYTHMS.tresillo.swing,
        tracks: PRESET_RHYTHMS.tresillo.tracks.map((t) => ({ ...t })),
    };

    function ensureAudio() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        if (!audioCtx) {
            audioCtx = new AudioCtx();
            synth = createDrumSynthesizer(audioCtx);
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => { });
        }
        return true;
    }

    function renderTracks() {
        tracksContainer.replaceChildren();
        if (bpmRange) bpmRange.value = String(state.bpm);
        if (bpmVal) bpmVal.textContent = String(state.bpm);
        if (swingRange) swingRange.value = String(Math.round(state.swing * 100));
        if (swingVal) swingVal.textContent = `${Math.round(state.swing * 100)}%`;

        for (const track of state.tracks) {
            const pattern = buildTrackPattern(track);
            const row = document.createElement("article");
            row.className = "track-row";
            row.dataset.trackId = track.id;

            const meta = document.createElement("div");
            meta.className = "track-meta";

            const titleBar = document.createElement("div");
            titleBar.className = "track-title-bar";

            const title = document.createElement("h2");
            title.textContent = track.label;

            const muteBtn = document.createElement("button");
            muteBtn.type = "button";
            muteBtn.className = `mute-btn${track.muted ? " is-muted" : ""}`;
            muteBtn.textContent = track.muted ? "Muted" : "Mute";
            muteBtn.addEventListener("click", () => {
                track.muted = !track.muted;
                renderTracks();
            });

            titleBar.append(title, muteBtn);

            const notation = document.createElement("div");
            notation.className = "track-notation";
            notation.textContent = formatEuclideanNotation(
                track.pulses,
                track.steps,
                track.rotation
            );

            const sliders = document.createElement("div");
            sliders.className = "track-sliders";

            const mkField = (labelText, value, min, max, onChange) => {
                const wrap = document.createElement("label");
                wrap.className = "mini-field";
                wrap.textContent = labelText;
                const input = document.createElement("input");
                input.type = "number";
                input.min = String(min);
                input.max = String(max);
                input.value = String(value);
                input.addEventListener("input", () => {
                    const parsed = Math.max(min, Math.min(max, Math.floor(Number(input.value) || min)));
                    onChange(parsed);
                    renderTracks();
                });
                wrap.appendChild(input);
                return wrap;
            };

            sliders.append(
                mkField("Pulses (k)", track.pulses, 0, track.steps, (v) => {
                    track.pulses = v;
                }),
                mkField("Steps (n)", track.steps, 2, 24, (v) => {
                    track.steps = v;
                    if (track.pulses > v) track.pulses = v;
                }),
                mkField("Rotate", track.rotation, 0, track.steps - 1, (v) => {
                    track.rotation = v;
                })
            );

            meta.append(titleBar, notation, sliders);

            const strip = document.createElement("div");
            strip.className = "steps-strip";
            const activeIdx = isPlaying ? stepCounter % pattern.length : -1;

            pattern.forEach((bit, idx) => {
                const cell = document.createElement("div");
                cell.className = "step-cell";
                if (bit === 1) cell.classList.add("is-pulse");
                if (idx === activeIdx) cell.classList.add("is-playhead");
                cell.dataset.step = String(idx);
                cell.textContent = String(idx + 1);
                strip.appendChild(cell);
            });

            row.append(meta, strip);
            tracksContainer.appendChild(row);
        }
    }

    function highlightPlayhead(currentTick) {
        for (const track of state.tracks) {
            const row = tracksContainer.querySelector(`[data-track-id="${track.id}"]`);
            if (!row) continue;
            const idx = currentTick % track.steps;
            row.querySelectorAll(".step-cell").forEach((cell, cellIdx) => {
                cell.classList.toggle("is-playhead", cellIdx === idx);
            });
        }
    }

    function scheduleNextTick() {
        if (!isPlaying) return;

        const baseStepSec = computeStepDurationSeconds(state.bpm, 2);
        const swingOffsetSec = computeSwingOffsetSeconds(stepCounter, baseStepSec, state.swing);
        const triggerTime = (audioCtx ? audioCtx.currentTime : 0) + 0.02 + swingOffsetSec;

        for (const track of state.tracks) {
            if (track.muted) continue;
            const pattern = buildTrackPattern(track);
            const localIdx = stepCounter % pattern.length;
            if (pattern[localIdx] === 1 && synth && audioCtx) {
                synth(track.id, triggerTime);
            }
        }

        highlightPlayhead(stepCounter);
        stepCounter += 1;

        schedulerTimer = setTimeout(scheduleNextTick, Math.max(40, baseStepSec * 1000));
    }

    function startPlayback() {
        if (isPlaying) return;
        ensureAudio();
        isPlaying = true;
        stepCounter = 0;
        playBtn.textContent = "Playing...";
        scheduleNextTick();
    }

    function stopPlayback() {
        isPlaying = false;
        if (schedulerTimer !== null) {
            clearTimeout(schedulerTimer);
            schedulerTimer = null;
        }
        playBtn.textContent = "Play";
        tracksContainer.querySelectorAll(".step-cell").forEach((cell) => {
            cell.classList.remove("is-playhead");
        });
    }

    playBtn.addEventListener("click", startPlayback);
    stopBtn.addEventListener("click", stopPlayback);

    bpmRange?.addEventListener("input", () => {
        state.bpm = Number(bpmRange.value) || 112;
        if (bpmVal) bpmVal.textContent = String(state.bpm);
    });

    swingRange?.addEventListener("input", () => {
        const pct = Number(swingRange.value) || 0;
        state.swing = pct / 100;
        if (swingVal) swingVal.textContent = `${pct}%`;
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_RHYTHMS[btn.dataset.preset];
            if (!preset) return;
            state.bpm = preset.bpm;
            state.swing = preset.swing;
            state.tracks = preset.tracks.map((t) => ({ ...t }));
            renderTracks();
        });
    });

    renderTracks();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
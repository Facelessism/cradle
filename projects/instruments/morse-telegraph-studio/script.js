import {
    PRESET_MESSAGES,
    getMorseTimings,
    encodeTextToMorse,
    decodeMorseToText,
    buildTimingTimeline,
    classifyPressDuration,
    classifyGapDuration,
    createCwAudioPlayer,
} from "./morseEngine.js";

function init() {
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const wpmRange = document.getElementById("wpm-range");
    const wpmVal = document.getElementById("wpm-val");
    const freqRange = document.getElementById("freq-range");
    const freqVal = document.getElementById("freq-val");
    const timingStats = document.getElementById("timing-stats");
    const textInput = document.getElementById("text-input");
    const morseInput = document.getElementById("morse-input");
    const durationBadge = document.getElementById("duration-badge");
    const timelineBar = document.getElementById("timeline-bar");
    const playBtn = document.getElementById("play-btn");
    const stopBtn = document.getElementById("stop-btn");
    const keyBtn = document.getElementById("telegraph-key-btn");
    const clearKeyerBtn = document.getElementById("clear-keyer-btn");
    const keyedMorseOut = document.getElementById("keyed-morse-out");
    const keyedTextOut = document.getElementById("keyed-text-out");

    if (!textInput || !morseInput || !timelineBar || !keyBtn) return;

    let audioCtx = null;
    let player = null;
    let pressStartMs = 0;
    let lastReleaseMs = 0;
    let stopLiveTone = null;
    let keyedBuffer = "";

    function ensureAudio() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!audioCtx) {
            audioCtx = new AudioCtx();
            player = createCwAudioPlayer(audioCtx);
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => { });
        }
        return player;
    }

    function renderTimingAndRibbon() {
        const wpm = Number(wpmRange?.value ?? 18);
        const freq = Number(freqRange?.value ?? 650);
        const timings = getMorseTimings(wpm);

        if (wpmVal) wpmVal.textContent = `${timings.wpm} WPM`;
        if (freqVal) freqVal.textContent = `${freq} Hz`;

        if (timingStats) {
            timingStats.textContent =
                `PARIS Timing — Dit: ${timings.ditMs.toFixed(1)} ms • Dah: ${timings.dahMs.toFixed(
                    1
                )} ms • Letter Gap: ${timings.interCharGapMs.toFixed(
                    1
                )} ms • Word Gap: ${timings.wordGapMs.toFixed(1)} ms`;
        }

        const timeline = buildTimingTimeline(morseInput.value, wpm);
        if (durationBadge) {
            durationBadge.textContent = `${(timeline.totalDurationMs / 1000).toFixed(2)}s`;
        }

        timelineBar.replaceChildren();
        const pxPerUnit = 8;
        for (const seg of timeline.segments) {
            const el = document.createElement("span");
            el.className = `seg seg-${seg.type}`;
            const units = seg.durationMs / Math.max(1, timings.ditMs);
            el.style.width = `${Math.max(3, Math.round(units * pxPerUnit))}px`;
            el.title = `${seg.type} (${seg.durationMs.toFixed(0)} ms)`;
            timelineBar.appendChild(el);
        }
    }

    function syncFromText() {
        morseInput.value = encodeTextToMorse(textInput.value);
        renderTimingAndRibbon();
    }

    function syncFromMorse() {
        textInput.value = decodeMorseToText(morseInput.value);
        renderTimingAndRibbon();
    }

    function beginKeyDown() {
        if (stopLiveTone) return;
        const now = performance.now();
        const wpm = Number(wpmRange?.value ?? 18);
        if (lastReleaseMs > 0 && keyedBuffer.length > 0) {
            const gapType = classifyGapDuration(now - lastReleaseMs, wpm);
            if (gapType === "word" && !keyedBuffer.endsWith(" / ")) {
                keyedBuffer += " / ";
            } else if (gapType === "letter" && !keyedBuffer.endsWith(" ")) {
                keyedBuffer += " ";
            }
        }
        pressStartMs = now;
        keyBtn.classList.add("is-down");
        const p = ensureAudio();
        if (p) {
            stopLiveTone = p.startTone(Number(freqRange?.value ?? 650), 0.25);
        }
    }

    function endKeyUp() {
        if (!pressStartMs) return;
        const now = performance.now();
        const durationMs = now - pressStartMs;
        pressStartMs = 0;
        lastReleaseMs = now;
        keyBtn.classList.remove("is-down");

        if (stopLiveTone) {
            stopLiveTone();
            stopLiveTone = null;
        }

        const wpm = Number(wpmRange?.value ?? 18);
        const symbol = classifyPressDuration(durationMs, wpm);
        keyedBuffer += symbol;

        if (keyedMorseOut) keyedMorseOut.textContent = keyedBuffer;
        if (keyedTextOut) keyedTextOut.textContent = decodeMorseToText(keyedBuffer) || "—";
    }

    keyBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        beginKeyDown();
    });
    window.addEventListener("pointerup", endKeyUp);

    window.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
            return;
        }
        if (e.code === "Space" && !e.repeat) {
            e.preventDefault();
            beginKeyDown();
        }
    });

    window.addEventListener("keyup", (e) => {
        if (e.code === "Space") {
            endKeyUp();
        }
    });

    clearKeyerBtn?.addEventListener("click", () => {
        keyedBuffer = "";
        lastReleaseMs = 0;
        if (keyedMorseOut) keyedMorseOut.textContent = "—";
        if (keyedTextOut) keyedTextOut.textContent = "—";
    });

    playBtn?.addEventListener("click", () => {
        const p = ensureAudio();
        if (!p) return;
        const wpm = Number(wpmRange?.value ?? 18);
        const freq = Number(freqRange?.value ?? 650);
        const timeline = buildTimingTimeline(morseInput.value, wpm);
        if (timeline.totalDurationMs > 0) {
            p.scheduleTimeline(timeline, freq, 0.25);
        }
    });

    stopBtn?.addEventListener("click", () => {
        player?.stopAll();
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_MESSAGES[btn.dataset.preset];
            if (!preset) return;
            textInput.value = preset.text;
            syncFromText();
        });
    });

    textInput.addEventListener("input", syncFromText);
    morseInput.addEventListener("input", syncFromMorse);
    wpmRange?.addEventListener("input", renderTimingAndRibbon);
    freqRange?.addEventListener("input", renderTimingAndRibbon);

    syncFromText();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
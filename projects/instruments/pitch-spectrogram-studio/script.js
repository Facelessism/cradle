import {
    applyWindow,
    detectPitchYin,
    frequencyToPitchInfo,
    buildSpectrogramColumnRgba,
} from "./pitchEngine.js";

function renderOscilloscope(canvas, samples) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#04040e";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    if (!samples || samples.length === 0) return;

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.8;
    ctx.beginPath();

    const step = Math.max(1, Math.floor(samples.length / w));
    for (let x = 0; x < w; x += 1) {
        const sampleIdx = Math.min(samples.length - 1, x * step);
        const y = (0.5 - samples[sampleIdx] * 0.45) * h;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
}

function init() {
    const sourceBadge = document.getElementById("source-badge");
    const noteDisplay = document.getElementById("note-display");
    const freqDisplay = document.getElementById("freq-display");
    const centsNeedle = document.getElementById("cents-needle");
    const centsDisplay = document.getElementById("cents-display");
    const micBtn = document.getElementById("mic-btn");
    const toneBtn = document.getElementById("tone-btn");
    const stopBtn = document.getElementById("stop-btn");
    const toneFreqRange = document.getElementById("tone-freq-range");
    const toneFreqVal = document.getElementById("tone-freq-val");
    const toneWaveSelect = document.getElementById("tone-wave-select");
    const statusBanner = document.getElementById("status-banner");
    const windowSelect = document.getElementById("window-select");
    const colormapSelect = document.getElementById("colormap-select");
    const specCanvas = document.getElementById("spectrogram-canvas");
    const waveCanvas = document.getElementById("waveform-canvas");

    if (!specCanvas || !waveCanvas || !micBtn || !toneBtn) return;

    const specCtx = specCanvas.getContext("2d");
    if (!specCtx) return;

    specCtx.fillStyle = "#04040e";
    specCtx.fillRect(0, 0, specCanvas.width, specCanvas.height);

    let audioCtx = null;
    let analyser = null;
    let micStream = null;
    let activeSourceNode = null;
    let toneOscillator = null;
    let rafId = null;

    function setStatus(msg, isError = false) {
        if (!statusBanner) return;
        statusBanner.classList.toggle("is-error", isError);
        statusBanner.textContent = msg;
    }

    function ensureAudioGraph() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
            throw new Error("Web Audio API is unsupported in this browser.");
        }
        if (!audioCtx) {
            audioCtx = new AudioCtx();
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => { });
        }
        if (!analyser) {
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 2048;
            analyser.smoothingTimeConstant = 0.25;
        }
    }

    function stopCurrentAudio() {
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        if (toneOscillator) {
            try {
                toneOscillator.stop();
                toneOscillator.disconnect();
            } catch {
                // Ignore already-stopped oscillator
            }
            toneOscillator = null;
        }
        if (activeSourceNode) {
            try {
                activeSourceNode.disconnect();
            } catch {
                // Ignore disconnection errors
            }
            activeSourceNode = null;
        }
        if (micStream) {
            for (const track of micStream.getTracks()) {
                track.stop();
            }
            micStream = null;
        }
        if (sourceBadge) sourceBadge.textContent = "Idle";
    }

    function startAnalysisLoop() {
        if (!analyser || !audioCtx) return;
        const timeBuffer = new Float32Array(analyser.fftSize);
        const freqBuffer = new Float32Array(analyser.frequencyBinCount);

        function frame() {
            analyser.getFloatTimeDomainData(timeBuffer);
            analyser.getFloatFrequencyData(freqBuffer);

            const windowType = windowSelect?.value || "hann";
            const colormap = colormapSelect?.value || "inferno";
            const windowed = applyWindow(timeBuffer, windowType);

            renderOscilloscope(waveCanvas, windowed);

            const colRgba = buildSpectrogramColumnRgba(freqBuffer, specCanvas.height, {
                minDb: -95,
                maxDb: -20,
                colormap,
                maxBinRatio: 0.45,
            });

            specCtx.drawImage(specCanvas, -1, 0);
            const colImage = new ImageData(colRgba, 1, specCanvas.height);
            specCtx.putImageData(colImage, specCanvas.width - 1, 0);

            const yinResult = detectPitchYin(timeBuffer, audioCtx.sampleRate, {
                threshold: 0.15,
                minFrequency: 55,
                maxFrequency: 1800,
            });

            if (yinResult.pitch && yinResult.frequencyHz) {
                noteDisplay.textContent = yinResult.pitch.noteName;
                freqDisplay.textContent = `${yinResult.frequencyHz.toFixed(2)} Hz`;
                const clampedCents = Math.max(-50, Math.min(50, yinResult.pitch.cents));
                const pct = 50 + clampedCents;
                if (centsNeedle) centsNeedle.style.left = `${pct}%`;
                const sign = yinResult.pitch.cents >= 0 ? "+" : "";
                if (centsDisplay) {
                    centsDisplay.textContent = `${sign}${yinResult.pitch.cents.toFixed(1)} cents`;
                }
            } else {
                noteDisplay.textContent = "--";
                freqDisplay.textContent = "0.00 Hz";
                if (centsNeedle) centsNeedle.style.left = "50%";
                if (centsDisplay) centsDisplay.textContent = "Listening...";
            }

            rafId = requestAnimationFrame(frame);
        }

        rafId = requestAnimationFrame(frame);
    }

    micBtn.addEventListener("click", async () => {
        try {
            stopCurrentAudio();
            ensureAudioGraph();
            if (!navigator.mediaDevices?.getUserMedia) {
                throw new Error("Microphone capture (getUserMedia) is unavailable.");
            }

            micStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                },
            });

            const micNode = audioCtx.createMediaStreamSource(micStream);
            micNode.connect(analyser);
            activeSourceNode = micNode;

            if (sourceBadge) sourceBadge.textContent = "Microphone Live";
            setStatus("Live microphone stream active.");
            startAnalysisLoop();
        } catch (err) {
            setStatus(`Microphone error: ${err.message}`, true);
        }
    });

    toneBtn.addEventListener("click", () => {
        try {
            stopCurrentAudio();
            ensureAudioGraph();

            const freq = Number(toneFreqRange?.value ?? 440);
            const osc = audioCtx.createOscillator();
            osc.type = toneWaveSelect?.value || "sawtooth";
            osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

            const gain = audioCtx.createGain();
            gain.gain.setValueAtTime(0.18, audioCtx.currentTime);

            osc.connect(gain);
            gain.connect(analyser);
            gain.connect(audioCtx.destination);
            osc.start();

            toneOscillator = osc;
            activeSourceNode = gain;

            if (sourceBadge) sourceBadge.textContent = `Tone ${freq} Hz`;
            setStatus(`Synthesizing internal ${freq} Hz ${osc.type} reference tone.`);
            startAnalysisLoop();
        } catch (err) {
            setStatus(err.message, true);
        }
    });

    stopBtn?.addEventListener("click", () => {
        stopCurrentAudio();
        setStatus("Audio analysis stopped.");
    });

    toneFreqRange?.addEventListener("input", () => {
        const hz = Number(toneFreqRange.value);
        const info = frequencyToPitchInfo(hz);
        if (toneFreqVal) {
            toneFreqVal.textContent = `${hz} Hz${info ? ` (${info.noteName})` : ""}`;
        }
        if (toneOscillator && audioCtx) {
            toneOscillator.frequency.setValueAtTime(hz, audioCtx.currentTime);
            if (sourceBadge) sourceBadge.textContent = `Tone ${hz} Hz`;
        }
    });

    toneWaveSelect?.addEventListener("change", () => {
        if (toneOscillator) {
            toneOscillator.type = toneWaveSelect.value;
        }
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
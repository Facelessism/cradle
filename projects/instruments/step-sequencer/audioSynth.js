export const STEPS_COUNT = 16;

export const DEFAULT_TRACKS = Object.freeze([
    { id: "kick", name: "Kick", color: "#38bdf8" },
    { id: "snare", name: "Snare", color: "#f43f5e" },
    { id: "hihat", name: "Hi-Hat", color: "#f59e0b" },
    { id: "bass", name: "Bass", color: "#10b981" },
]);

export const PRESET_PATTERNS = Object.freeze({
    fourOnFloor: {
        name: "Four on the Floor",
        bpm: 124,
        swing: 0,
        tracks: {
            kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
            bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
        },
    },
    breakbeat: {
        name: "Syncopated Breakbeat",
        bpm: 132,
        swing: 12,
        tracks: {
            kick: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0],
            bass: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0],
        },
    },
    hiphop: {
        name: "Lo-Fi Boom Bap",
        bpm: 92,
        swing: 22,
        tracks: {
            kick: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            hihat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
            bass: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],
        },
    },
});

const BASS_NOTES_HZ = Object.freeze([
    55.0, 55.0, 65.41, 73.42,
    55.0, 82.41, 65.41, 73.42,
    49.0, 49.0, 61.74, 65.41,
    55.0, 73.42, 65.41, 55.0,
]);

export function createEmptyPattern() {
    return {
        kick: Array(STEPS_COUNT).fill(0),
        snare: Array(STEPS_COUNT).fill(0),
        hihat: Array(STEPS_COUNT).fill(0),
        bass: Array(STEPS_COUNT).fill(0),
    };
}

export function clonePattern(pattern) {
    return {
        kick: pattern.kick.slice(),
        snare: pattern.snare.slice(),
        hihat: pattern.hihat.slice(),
        bass: pattern.bass.slice(),
    };
}

export function computeStepDelayMs(bpm, stepIndex, swingPercent = 0) {
    const safeBpm = Math.max(60, Math.min(200, Number(bpm) || 120));
    const sixteenthMs = (60 / safeBpm / 4) * 1000;
    const swing = Math.max(0, Math.min(40, Number(swingPercent) || 0)) / 100;
    const isOddStep = stepIndex % 2 === 1;
    return isOddStep ? sixteenthMs * (1 - swing * 0.5) : sixteenthMs * (1 + swing * 0.5);
}

export function createDrumSynth(audioCtx) {
    let noiseBuffer = null;

    function ensureNoiseBuffer() {
        if (noiseBuffer) return noiseBuffer;
        const bufferSize = Math.floor(audioCtx.sampleRate * 0.25);
        noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i += 1) {
            data[i] = Math.random() * 2 - 1;
        }
        return noiseBuffer;
    }

    function triggerKick(time = audioCtx.currentTime, gainLevel = 0.85) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(145, time);
        osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

        gain.gain.setValueAtTime(gainLevel, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.3);
    }

    function triggerSnare(time = audioCtx.currentTime, gainLevel = 0.45) {
        const noise = audioCtx.createBufferSource();
        noise.buffer = ensureNoiseBuffer();

        const filter = audioCtx.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.setValueAtTime(1100, time);

        const nGain = audioCtx.createGain();
        nGain.gain.setValueAtTime(gainLevel, time);
        nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(audioCtx.destination);
        noise.start(time);
        noise.stop(time + 0.18);

        const osc = audioCtx.createOscillator();
        const oGain = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(190, time);
        osc.frequency.exponentialRampToValueAtTime(95, time + 0.08);
        oGain.gain.setValueAtTime(gainLevel * 0.55, time);
        oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

        osc.connect(oGain);
        oGain.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.12);
    }

    function triggerHihat(time = audioCtx.currentTime, gainLevel = 0.28) {
        const noise = audioCtx.createBufferSource();
        noise.buffer = ensureNoiseBuffer();

        const filter = audioCtx.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.setValueAtTime(7000, time);

        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(gainLevel, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        noise.start(time);
        noise.stop(time + 0.065);
    }

    function triggerBass(time = audioCtx.currentTime, stepIndex = 0, gainLevel = 0.32) {
        const osc = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const gain = audioCtx.createGain();

        const freq = BASS_NOTES_HZ[stepIndex % BASS_NOTES_HZ.length];
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, time);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(520, time);
        filter.frequency.exponentialRampToValueAtTime(160, time + 0.18);

        gain.gain.setValueAtTime(gainLevel, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.24);
    }

    function triggerTrack(trackId, stepIndex, time = audioCtx.currentTime) {
        if (trackId === "kick") triggerKick(time);
        else if (trackId === "snare") triggerSnare(time);
        else if (trackId === "hihat") triggerHihat(time);
        else if (trackId === "bass") triggerBass(time, stepIndex);
    }

    return {
        triggerKick,
        triggerSnare,
        triggerHihat,
        triggerBass,
        triggerTrack,
    };
}
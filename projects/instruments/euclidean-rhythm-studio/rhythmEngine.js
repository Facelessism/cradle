export const PRESET_RHYTHMS = Object.freeze({
    tresillo: {
        name: "Tresillo / Bossa Clave",
        bpm: 112,
        swing: 0,
        tracks: [
            { id: "kick", label: "Kick", steps: 8, pulses: 3, rotation: 0, muted: false },
            { id: "snare", label: "Snare", steps: 8, pulses: 2, rotation: 2, muted: false },
            { id: "hihat", label: "Hi-Hat", steps: 8, pulses: 5, rotation: 0, muted: false },
            { id: "rim", label: "Rimshot", steps: 16, pulses: 5, rotation: 1, muted: false },
        ],
    },
    cinquillo: {
        name: "Cinquillo Polyrhythm",
        bpm: 104,
        swing: 0.08,
        tracks: [
            { id: "kick", label: "Kick", steps: 8, pulses: 3, rotation: 0, muted: false },
            { id: "snare", label: "Snare", steps: 12, pulses: 5, rotation: 0, muted: false },
            { id: "hihat", label: "Hi-Hat", steps: 8, pulses: 5, rotation: 0, muted: false },
            { id: "rim", label: "Rimshot", steps: 12, pulses: 7, rotation: 2, muted: false },
        ],
    },
    afro: {
        name: "Afro-Cuban 12/8",
        bpm: 124,
        swing: 0.04,
        tracks: [
            { id: "kick", label: "Kick", steps: 12, pulses: 4, rotation: 0, muted: false },
            { id: "snare", label: "Snare", steps: 12, pulses: 3, rotation: 2, muted: false },
            { id: "hihat", label: "Hi-Hat", steps: 12, pulses: 7, rotation: 0, muted: false },
            { id: "rim", label: "Rimshot", steps: 16, pulses: 5, rotation: 3, muted: false },
        ],
    },
});

export function generateEuclideanPattern(pulses, steps) {
    const n = Math.max(1, Math.min(32, Math.floor(Number(steps))));
    const k = Math.max(0, Math.min(n, Math.floor(Number(pulses))));

    if (k === 0) {
        return Array(n).fill(0);
    }
    if (k === n) {
        return Array(n).fill(1);
    }

    let pattern = [];
    let counts = [];
    let remainders = [];

    let divisor = n - k;
    remainders.push(k);
    let level = 0;

    while (true) {
        counts.push(Math.floor(divisor / remainders[level]));
        remainders.push(divisor % remainders[level]);
        divisor = remainders[level];
        level += 1;
        if (remainders[level] <= 1) {
            break;
        }
    }
    counts.push(divisor);

    function build(lv) {
        if (lv === -1) {
            pattern.push(0);
        } else if (lv === -2) {
            pattern.push(1);
        } else {
            for (let i = 0; i < counts[lv]; i += 1) {
                build(lv - 1);
            }
            if (remainders[lv] !== 0) {
                build(lv - 2);
            }
        }
    }

    build(level);

    const firstOne = pattern.indexOf(1);
    if (firstOne > 0) {
        return [...pattern.slice(firstOne), ...pattern.slice(0, firstOne)];
    }
    return pattern;
}

export function rotatePattern(pattern, rotation = 0) {
    if (!Array.isArray(pattern) || pattern.length === 0) {
        return [];
    }
    const len = pattern.length;
    const shift = ((Math.floor(Number(rotation)) % len) + len) % len;
    if (shift === 0) {
        return pattern.slice();
    }
    const rotated = new Array(len);
    for (let i = 0; i < len; i += 1) {
        rotated[(i + shift) % len] = pattern[i];
    }
    return rotated;
}

export function computeStepDurationSeconds(bpm, subdivisionsPerBeat = 2) {
    const safeBpm = Math.max(40, Math.min(240, Number(bpm) || 120));
    const safeSub = Math.max(1, Number(subdivisionsPerBeat) || 2);
    return 60 / safeBpm / safeSub;
}

export function computeSwingOffsetSeconds(stepIndex, baseStepSeconds, swingAmount = 0) {
    const swing = Math.max(0, Math.min(0.45, Number(swingAmount) || 0));
    if (stepIndex % 2 === 1) {
        return baseStepSeconds * swing;
    }
    return 0;
}

export function formatEuclideanNotation(pulses, steps, rotation = 0) {
    const rot = Math.floor(Number(rotation)) || 0;
    return rot === 0 ? `E(${pulses}, ${steps})` : `E(${pulses}, ${steps}) rot ${rot}`;
}

export function buildTrackPattern(track) {
    const base = generateEuclideanPattern(track.pulses, track.steps);
    return rotatePattern(base, track.rotation || 0);
}

export function createDrumSynthesizer(audioCtx) {
    let noiseBuffer = null;

    function getNoiseBuffer() {
        if (noiseBuffer) return noiseBuffer;
        const sampleRate = audioCtx.sampleRate;
        const length = Math.floor(sampleRate * 0.25);
        const buffer = audioCtx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) {
            data[i] = Math.random() * 2 - 1;
        }
        noiseBuffer = buffer;
        return buffer;
    }

    function triggerKick(time) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(145, time);
        osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

        gain.gain.setValueAtTime(0.95, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.3);
    }

    function triggerSnare(time) {
        const noise = audioCtx.createBufferSource();
        noise.buffer = getNoiseBuffer();

        const filter = audioCtx.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.setValueAtTime(1100, time);

        const noiseGain = audioCtx.createGain();
        noiseGain.gain.setValueAtTime(0.42, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(audioCtx.destination);
        noise.start(time);
        noise.stop(time + 0.18);

        const bodyOsc = audioCtx.createOscillator();
        const bodyGain = audioCtx.createGain();
        bodyOsc.type = "triangle";
        bodyOsc.frequency.setValueAtTime(190, time);
        bodyOsc.frequency.exponentialRampToValueAtTime(95, time + 0.08);
        bodyGain.gain.setValueAtTime(0.32, time);
        bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);

        bodyOsc.connect(bodyGain);
        bodyGain.connect(audioCtx.destination);
        bodyOsc.start(time);
        bodyOsc.stop(time + 0.12);
    }

    function triggerHiHat(time) {
        const noise = audioCtx.createBufferSource();
        noise.buffer = getNoiseBuffer();

        const filter = audioCtx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(7500, time);
        filter.Q.setValueAtTime(1.8, time);

        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0.24, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        noise.start(time);
        noise.stop(time + 0.07);
    }

    function triggerRimshot(time) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(840, time);
        osc.frequency.exponentialRampToValueAtTime(420, time + 0.03);

        const filter = audioCtx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1600, time);
        filter.Q.setValueAtTime(4.0, time);

        gain.gain.setValueAtTime(0.3, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(time);
        osc.stop(time + 0.06);
    }

    return function triggerVoice(voiceId, time) {
        if (voiceId === "kick") triggerKick(time);
        else if (voiceId === "snare") triggerSnare(time);
        else if (voiceId === "hihat") triggerHiHat(time);
        else if (voiceId === "rim") triggerRimshot(time);
    };
}
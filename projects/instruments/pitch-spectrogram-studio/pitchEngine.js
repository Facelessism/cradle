const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export const VALID_WINDOWS = new Set(["hann", "hamming", "rectangular"]);
export const VALID_COLORMAPS = new Set(["inferno", "viridis", "oceanic"]);

const COLORMAP_STOPS = Object.freeze({
    inferno: [
        [4, 4, 14],
        [72, 16, 112],
        [183, 55, 121],
        [251, 136, 97],
        [252, 253, 191],
    ],
    viridis: [
        [14, 10, 42],
        [59, 82, 139],
        [33, 145, 140],
        [94, 201, 98],
        [253, 231, 37],
    ],
    oceanic: [
        [4, 7, 15],
        [13, 59, 102],
        [2, 132, 199],
        [56, 189, 248],
        [240, 249, 255],
    ],
});

export function buildWindowCoefficients(size, windowType = "hann") {
    const n = Math.floor(Number(size));
    if (!Number.isInteger(n) || n < 2) {
        throw new RangeError(`Window size (${String(size)}) must be an integer >= 2.`);
    }
    const kind = String(windowType || "hann").toLowerCase();
    if (!VALID_WINDOWS.has(kind)) {
        throw new Error(`Unsupported window function "${windowType}". Allowed: hann, hamming, rectangular.`);
    }

    const coeffs = new Float32Array(n);
    if (kind === "rectangular") {
        coeffs.fill(1);
        return coeffs;
    }

    const denom = n - 1;
    for (let i = 0; i < n; i += 1) {
        const phase = (2 * Math.PI * i) / denom;
        if (kind === "hamming") {
            coeffs[i] = 0.54 - 0.46 * Math.cos(phase);
        } else {
            coeffs[i] = 0.5 * (1 - Math.cos(phase));
        }
    }
    return coeffs;
}

export function applyWindow(samples, windowType = "hann") {
    if (!samples || typeof samples.length !== "number" || samples.length < 2) {
        throw new TypeError("Samples must be a numeric array or TypedArray of length >= 2.");
    }
    const coeffs = buildWindowCoefficients(samples.length, windowType);
    const windowed = new Float32Array(samples.length);
    for (let i = 0; i < samples.length; i += 1) {
        windowed[i] = samples[i] * coeffs[i];
    }
    return windowed;
}

export function computeRmsAmplitude(samples) {
    if (!samples || samples.length === 0) return 0;
    let sumSq = 0;
    for (let i = 0; i < samples.length; i += 1) {
        const s = samples[i];
        sumSq += s * s;
    }
    return Math.sqrt(sumSq / samples.length);
}

export function frequencyToPitchInfo(frequencyHz, a4Hz = 440) {
    if (typeof frequencyHz !== "number" || !Number.isFinite(frequencyHz) || frequencyHz <= 0) {
        return null;
    }
    const exactMidi = 69 + 12 * Math.log2(frequencyHz / a4Hz);
    const nearestMidi = Math.round(exactMidi);
    const cents = Math.round((exactMidi - nearestMidi) * 1000) / 10;
    const noteIndex = ((nearestMidi % 12) + 12) % 12;
    const octave = Math.floor(nearestMidi / 12) - 1;

    return {
        frequencyHz,
        midi: nearestMidi,
        noteName: `${NOTE_NAMES[noteIndex]}${octave}`,
        cents,
    };
}

export function detectPitchYin(samples, sampleRate, options = {}) {
    if (!samples || typeof samples.length !== "number" || samples.length < 32) {
        throw new TypeError("YIN detector requires at least 32 audio samples.");
    }
    if (typeof sampleRate !== "number" || !Number.isFinite(sampleRate) || sampleRate <= 0) {
        throw new RangeError(`Invalid sampleRate (${String(sampleRate)}): expected positive Hz.`);
    }

    const threshold = Math.max(0.01, Math.min(0.5, Number(options.threshold ?? 0.15)));
    const minFreq = Math.max(20, Number(options.minFrequency ?? 55));
    const maxFreq = Math.min(sampleRate / 2, Number(options.maxFrequency ?? 1800));
    const rmsGate = Math.max(0, Number(options.rmsThreshold ?? 0.008));

    const rms = computeRmsAmplitude(samples);
    if (rms < rmsGate) {
        return {
            frequencyHz: null,
            probability: 0,
            rms,
            pitch: null,
        };
    }

    const halfLen = Math.floor(samples.length / 2);
    const minTau = Math.max(2, Math.floor(sampleRate / maxFreq));
    const maxTau = Math.min(halfLen - 1, Math.ceil(sampleRate / minFreq));

    if (maxTau <= minTau + 2) {
        return {
            frequencyHz: null,
            probability: 0,
            rms,
            pitch: null,
        };
    }

    const diff = new Float32Array(maxTau + 1);
    for (let tau = 1; tau <= maxTau; tau += 1) {
        let sum = 0;
        for (let j = 0; j < halfLen; j += 1) {
            const delta = samples[j] - samples[j + tau];
            sum += delta * delta;
        }
        diff[tau] = sum;
    }

    const cmnd = new Float32Array(maxTau + 1);
    cmnd[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= maxTau; tau += 1) {
        runningSum += diff[tau];
        cmnd[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
    }

    let chosenTau = -1;
    for (let tau = minTau; tau <= maxTau; tau += 1) {
        if (cmnd[tau] < threshold) {
            while (tau + 1 <= maxTau && cmnd[tau + 1] < cmnd[tau]) {
                tau += 1;
            }
            chosenTau = tau;
            break;
        }
    }

    if (chosenTau === -1) {
        let globalMinVal = Infinity;
        let globalMinTau = -1;
        for (let tau = minTau; tau <= maxTau; tau += 1) {
            if (cmnd[tau] < globalMinVal) {
                globalMinVal = cmnd[tau];
                globalMinTau = tau;
            }
        }
        if (globalMinVal <= 0.35) {
            chosenTau = globalMinTau;
        }
    }

    if (chosenTau === -1) {
        return {
            frequencyHz: null,
            probability: 0,
            rms,
            pitch: null,
        };
    }

    let refinedTau = chosenTau;
    if (chosenTau > 1 && chosenTau < maxTau) {
        const s0 = cmnd[chosenTau - 1];
        const s1 = cmnd[chosenTau];
        const s2 = cmnd[chosenTau + 1];
        const denom = 2 * (2 * s1 - s2 - s0);
        if (Math.abs(denom) > 1e-12) {
            refinedTau = chosenTau + (s2 - s0) / denom;
        }
    }

    const frequencyHz = sampleRate / refinedTau;
    const probability = Math.max(0, Math.min(1, 1 - cmnd[chosenTau]));

    return {
        frequencyHz,
        probability,
        rms,
        pitch: frequencyToPitchInfo(frequencyHz, options.a4Hz ?? 440),
    };
}

export function mapDbToRgb(dbValue, options = {}) {
    const minDb = Number(options.minDb ?? -100);
    const maxDb = Number(options.maxDb ?? -20);
    const colormapName = String(options.colormap || "inferno").toLowerCase();
    const stops = COLORMAP_STOPS[colormapName] || COLORMAP_STOPS.inferno;

    const span = Math.max(1e-6, maxDb - minDb);
    const norm = Math.max(0, Math.min(1, (Number(dbValue) - minDb) / span));
    const scaled = norm * (stops.length - 1);
    const idx0 = Math.floor(scaled);
    const idx1 = Math.min(stops.length - 1, idx0 + 1);
    const frac = scaled - idx0;

    const c0 = stops[idx0];
    const c1 = stops[idx1];

    return [
        Math.round(c0[0] + (c1[0] - c0[0]) * frac),
        Math.round(c0[1] + (c1[1] - c0[1]) * frac),
        Math.round(c0[2] + (c1[2] - c0[2]) * frac),
    ];
}

export function buildSpectrogramColumnRgba(dbBins, height, options = {}) {
    const targetHeight = Math.max(1, Math.floor(Number(height)));
    const rgba = new Uint8ClampedArray(targetHeight * 4);
    if (!dbBins || dbBins.length === 0) {
        return rgba;
    }

    const maxBinRatio = Math.max(0.05, Math.min(1, Number(options.maxBinRatio ?? 0.5)));
    const usableBins = Math.max(1, Math.floor(dbBins.length * maxBinRatio));

    for (let y = 0; y < targetHeight; y += 1) {
        const invertedRatio = 1 - y / Math.max(1, targetHeight - 1);
        const binIdx = Math.min(usableBins - 1, Math.floor(invertedRatio * usableBins));
        const [r, g, b] = mapDbToRgb(dbBins[binIdx], options);
        const offset = y * 4;
        rgba[offset] = r;
        rgba[offset + 1] = g;
        rgba[offset + 2] = b;
        rgba[offset + 3] = 255;
    }

    return rgba;
}

export function synthesizeTestSignal(options = {}) {
    const frequencyHz = Number(options.frequencyHz ?? 440);
    const sampleRate = Number(options.sampleRate ?? 44100);
    const length = Math.max(64, Math.floor(Number(options.length ?? 2048)));
    const waveform = String(options.waveform || "sine").toLowerCase();
    const amplitude = Math.max(0.01, Math.min(1, Number(options.amplitude ?? 0.6)));

    const buffer = new Float32Array(length);
    for (let i = 0; i < length; i += 1) {
        const t = i / sampleRate;
        const phase = (t * frequencyHz) % 1;
        let sample = 0;
        if (waveform === "sawtooth") {
            sample = 2 * phase - 1;
        } else if (waveform === "square") {
            sample = phase < 0.5 ? 1 : -1;
        } else if (waveform === "triangle") {
            sample = 4 * Math.abs(phase - 0.5) - 1;
        } else {
            sample = Math.sin(2 * Math.PI * frequencyHz * t);
        }
        buffer[i] = sample * amplitude;
    }
    return buffer;
}
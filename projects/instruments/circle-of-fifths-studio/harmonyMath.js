export const CIRCLE_ORDER = Object.freeze([
    { index: 0, major: "C", minor: "Am", sharps: 0, flats: 0, pc: 0, signature: "0" },
    { index: 1, major: "G", minor: "Em", sharps: 1, flats: 0, pc: 7, signature: "1♯" },
    { index: 2, major: "D", minor: "Bm", sharps: 2, flats: 0, pc: 2, signature: "2♯" },
    { index: 3, major: "A", minor: "F♯m", sharps: 3, flats: 0, pc: 9, signature: "3♯" },
    { index: 4, major: "E", minor: "C♯m", sharps: 4, flats: 0, pc: 4, signature: "4♯" },
    { index: 5, major: "B", minor: "G♯m", sharps: 5, flats: 0, pc: 11, signature: "5♯" },
    { index: 6, major: "F♯", minor: "D♯m", sharps: 6, flats: 6, pc: 6, signature: "6♯/6♭" },
    { index: 7, major: "D♭", minor: "B♭m", sharps: 0, flats: 5, pc: 1, signature: "5♭" },
    { index: 8, major: "A♭", minor: "Fm", sharps: 0, flats: 4, pc: 8, signature: "4♭" },
    { index: 9, major: "E♭", minor: "Cm", sharps: 0, flats: 3, pc: 3, signature: "3♭" },
    { index: 10, major: "B♭", minor: "Gm", sharps: 0, flats: 2, pc: 10, signature: "2♭" },
    { index: 11, major: "F", minor: "Dm", sharps: 0, flats: 1, pc: 5, signature: "1♭" },
]);

const NOTE_NAMES_SHARP = Object.freeze([
    "C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B",
]);

const NOTE_NAMES_FLAT = Object.freeze([
    "C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B",
]);

const MAJOR_SCALE_INTERVALS = Object.freeze([0, 2, 4, 5, 7, 9, 11]);
const MINOR_SCALE_INTERVALS = Object.freeze([0, 2, 3, 5, 7, 8, 10]);

const MAJOR_DIATONIC_ROMANS = Object.freeze(["I", "ii", "iii", "IV", "V", "vi", "vii°"]);
const MINOR_DIATONIC_ROMANS = Object.freeze(["i", "ii°", "III", "iv", "v", "VI", "VII"]);

const MAJOR_DIATONIC_QUALITIES = Object.freeze([
    "maj", "min", "min", "maj", "maj", "min", "dim",
]);
const MINOR_DIATONIC_QUALITIES = Object.freeze([
    "min", "dim", "maj", "min", "min", "maj", "maj",
]);

const CHORD_INTERVALS = Object.freeze({
    maj: [0, 4, 7],
    min: [0, 3, 7],
    dim: [0, 3, 6],
    aug: [0, 4, 8],
    maj7: [0, 4, 7, 11],
    min7: [0, 3, 7, 10],
    dom7: [0, 4, 7, 10],
    dim7: [0, 3, 6, 9],
    m7b5: [0, 3, 6, 10],
});

export const PRESET_PROGRESSIONS = Object.freeze({
    pop: {
        name: "Pop Anthem (I – V – vi – IV)",
        mode: "major",
        degrees: [0, 4, 5, 3],
    },
    jazz: {
        name: "Jazz Turnaround (ii – V – I – vi)",
        mode: "major",
        degrees: [1, 4, 0, 5],
    },
    fifties: {
        name: "50s Doo-Wop (I – vi – IV – V)",
        mode: "major",
        degrees: [0, 5, 3, 4],
    },
    andalusian: {
        name: "Minor Descent (i – VII – VI – v)",
        mode: "minor",
        degrees: [0, 6, 5, 4],
    },
});

export function mod12(n) {
    return ((Math.trunc(Number(n)) % 12) + 12) % 12;
}

export function prefersFlats(keyEntry) {
    return keyEntry.flats > 0 && keyEntry.sharps === 0;
}

export function pitchClassToName(pc, useFlats = false) {
    const idx = mod12(pc);
    return useFlats ? NOTE_NAMES_FLAT[idx] : NOTE_NAMES_SHARP[idx];
}

export function midiToFrequency(midiNote) {
    return 440 * Math.pow(2, (Number(midiNote) - 69) / 12);
}

export function getKeyEntryByPitchClass(pc) {
    const target = mod12(pc);
    return CIRCLE_ORDER.find((entry) => entry.pc === target) || CIRCLE_ORDER[0];
}

export function buildScalePitchClasses(tonicPc, mode = "major") {
    const intervals = mode === "minor" ? MINOR_SCALE_INTERVALS : MAJOR_SCALE_INTERVALS;
    return intervals.map((step) => mod12(tonicPc + step));
}

export function buildChordPitchClasses(rootPc, quality = "maj") {
    const shape = CHORD_INTERVALS[quality] || CHORD_INTERVALS.maj;
    return shape.map((step) => mod12(rootPc + step));
}

export function buildDiatonicChords(tonicPc, mode = "major", includeSevenths = false) {
    const keyEntry = getKeyEntryByPitchClass(tonicPc);
    const useFlats = prefersFlats(keyEntry);
    const scale = buildScalePitchClasses(tonicPc, mode);
    const romans = mode === "minor" ? MINOR_DIATONIC_ROMANS : MAJOR_DIATONIC_ROMANS;
    const baseQualities =
        mode === "minor" ? MINOR_DIATONIC_QUALITIES : MAJOR_DIATONIC_QUALITIES;

    return scale.map((rootPc, degree) => {
        let quality = baseQualities[degree];
        if (includeSevenths) {
            if (mode === "major") {
                if (degree === 0 || degree === 3) quality = "maj7";
                else if (degree === 4) quality = "dom7";
                else if (degree === 6) quality = "m7b5";
                else quality = "min7";
            } else {
                if (degree === 2 || degree === 5) quality = "maj7";
                else if (degree === 6) quality = "dom7";
                else if (degree === 1) quality = "m7b5";
                else quality = "min7";
            }
        }

        const pitchClasses = buildChordPitchClasses(rootPc, quality);
        const notes = pitchClasses.map((pc) => pitchClassToName(pc, useFlats));
        const rootName = pitchClassToName(rootPc, useFlats);
        const suffix =
            quality === "maj"
                ? ""
                : quality === "min"
                    ? "m"
                    : quality === "dim"
                        ? "°"
                        : quality === "maj7"
                            ? "maj7"
                            : quality === "min7"
                                ? "m7"
                                : quality === "dom7"
                                    ? "7"
                                    : quality === "m7b5"
                                        ? "ø7"
                                        : quality;

        return {
            degree,
            roman: includeSevenths && !romans[degree].includes("7") ? `${romans[degree]}7` : romans[degree],
            rootPc,
            rootName,
            quality,
            symbol: `${rootName}${suffix}`,
            pitchClasses,
            notes,
        };
    });
}

export function pitchClassesToMidiVoicing(pitchClasses, baseOctave = 4, inversion = 0) {
    if (!Array.isArray(pitchClasses) || pitchClasses.length === 0) {
        return [];
    }
    const midiNotes = [];
    let prevMidi = (baseOctave + 1) * 12 + mod12(pitchClasses[0]);
    midiNotes.push(prevMidi);

    for (let i = 1; i < pitchClasses.length; i += 1) {
        let candidate = (baseOctave + 1) * 12 + mod12(pitchClasses[i]);
        while (candidate <= prevMidi) {
            candidate += 12;
        }
        midiNotes.push(candidate);
        prevMidi = candidate;
    }

    const invSteps = Math.max(0, Math.floor(Number(inversion))) % midiNotes.length;
    for (let i = 0; i < invSteps; i += 1) {
        midiNotes[0] += 12;
        midiNotes.sort((a, b) => a - b);
    }

    return midiNotes;
}

export function optimizeVoiceLeading(prevMidi, targetPitchClasses, baseOctave = 4) {
    if (!Array.isArray(prevMidi) || prevMidi.length === 0) {
        return pitchClassesToMidiVoicing(targetPitchClasses, baseOctave, 0);
    }

    const prevCenter =
        prevMidi.reduce((sum, n) => sum + n, 0) / prevMidi.length;

    let bestVoicing = null;
    let bestCost = Infinity;

    for (let inv = 0; inv < targetPitchClasses.length; inv += 1) {
        for (let octShift = -1; octShift <= 1; octShift += 1) {
            const candidate = pitchClassesToMidiVoicing(
                targetPitchClasses,
                baseOctave + octShift,
                inv
            );
            const candCenter =
                candidate.reduce((sum, n) => sum + n, 0) / candidate.length;

            if (candCenter < 48 || candCenter > 76) continue;

            let cost = 0;
            const minLen = Math.min(prevMidi.length, candidate.length);
            for (let i = 0; i < minLen; i += 1) {
                cost += Math.abs(candidate[i] - prevMidi[i]);
            }
            cost += Math.abs(candCenter - prevCenter) * 0.5;

            if (cost < bestCost) {
                bestCost = cost;
                bestVoicing = candidate;
            }
        }
    }

    return bestVoicing || pitchClassesToMidiVoicing(targetPitchClasses, baseOctave, 0);
}

export function createChordSynth(audioCtx) {
    return function playMidiChord(midiNotes, durationSec = 0.9, waveform = "triangle") {
        const now = audioCtx.currentTime;
        const masterGain = audioCtx.createGain();
        const voiceLevel = 0.22 / Math.max(1, midiNotes.length);

        masterGain.gain.setValueAtTime(0.0001, now);
        masterGain.gain.linearRampToValueAtTime(1.0, now + 0.03);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
        masterGain.connect(audioCtx.destination);

        for (const midi of midiNotes) {
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = waveform;
            osc.frequency.setValueAtTime(midiToFrequency(midi), now);
            g.gain.setValueAtTime(voiceLevel, now);
            osc.connect(g);
            g.connect(masterGain);
            osc.start(now);
            osc.stop(now + durationSec + 0.05);
        }
    };
}
export const NOTE_NAMES = Object.freeze([
    "C",
    "C#",
    "D",
    "D#",
    "E",
    "F",
    "F#",
    "G",
    "G#",
    "A",
    "A#",
    "B",
]);

export const FLAT_MAP = Object.freeze({
    Db: "C#",
    Eb: "D#",
    Gb: "F#",
    Ab: "G#",
    Bb: "A#",
});

export const CHORD_FORMULAS = Object.freeze({
    maj: { id: "maj", name: "Major", symbol: "", intervals: [0, 4, 7] },
    min: { id: "min", name: "Minor", symbol: "m", intervals: [0, 3, 7] },
    dim: { id: "dim", name: "Diminished", symbol: "dim", intervals: [0, 3, 6] },
    aug: { id: "aug", name: "Augmented", symbol: "aug", intervals: [0, 4, 8] },
    sus2: { id: "sus2", name: "Suspended 2", symbol: "sus2", intervals: [0, 2, 7] },
    sus4: { id: "sus4", name: "Suspended 4", symbol: "sus4", intervals: [0, 5, 7] },
    maj7: { id: "maj7", name: "Major 7th", symbol: "maj7", intervals: [0, 4, 7, 11] },
    min7: { id: "min7", name: "Minor 7th", symbol: "m7", intervals: [0, 3, 7, 10] },
    dom7: { id: "dom7", name: "Dominant 7th", symbol: "7", intervals: [0, 4, 7, 10] },
    dim7: { id: "dim7", name: "Diminished 7th", symbol: "dim7", intervals: [0, 3, 6, 9] },
    m7b5: { id: "m7b5", name: "Half-Dim 7th", symbol: "m7b5", intervals: [0, 3, 6, 10] },
    add9: { id: "add9", name: "Add 9", symbol: "add9", intervals: [0, 4, 7, 2] },
});

export const SCALE_FORMULAS = Object.freeze({
    major: { id: "major", name: "Major (Ionian)", intervals: [0, 2, 4, 5, 7, 9, 11] },
    minor: { id: "minor", name: "Natural Minor (Aeolian)", intervals: [0, 2, 3, 5, 7, 8, 10] },
    harmonicMinor: { id: "harmonicMinor", name: "Harmonic Minor", intervals: [0, 2, 3, 5, 7, 8, 11] },
    pentatonicMajor: { id: "pentatonicMajor", name: "Major Pentatonic", intervals: [0, 2, 4, 7, 9] },
    pentatonicMinor: { id: "pentatonicMinor", name: "Minor Pentatonic", intervals: [0, 3, 5, 7, 10] },
    blues: { id: "blues", name: "Blues", intervals: [0, 3, 5, 6, 7, 10] },
    dorian: { id: "dorian", name: "Dorian", intervals: [0, 2, 3, 5, 7, 9, 10] },
    mixolydian: { id: "mixolydian", name: "Mixolydian", intervals: [0, 2, 4, 5, 7, 9, 10] },
});

export const STANDARD_GUITAR_TUNING = Object.freeze(["E", "A", "D", "G", "B", "E"]);

export const PIANO_OCTAVE_KEYS = Object.freeze([
    { pc: 0, note: "C", sharp: false },
    { pc: 1, note: "C#", sharp: true },
    { pc: 2, note: "D", sharp: false },
    { pc: 3, note: "D#", sharp: true },
    { pc: 4, note: "E", sharp: false },
    { pc: 5, note: "F", sharp: false },
    { pc: 6, note: "F#", sharp: true },
    { pc: 7, note: "G", sharp: false },
    { pc: 8, note: "G#", sharp: true },
    { pc: 9, note: "A", sharp: false },
    { pc: 10, note: "A#", sharp: true },
    { pc: 11, note: "B", sharp: false },
]);

export function mod12(n) {
    return ((Math.trunc(Number(n)) % 12) + 12) % 12;
}

export function noteToPitchClass(noteName) {
    const clean = String(noteName || "").trim();
    const normalized = FLAT_MAP[clean] || clean;
    const idx = NOTE_NAMES.indexOf(normalized);
    if (idx === -1) {
        throw new Error(`Unknown note name "${noteName}".`);
    }
    return idx;
}

export function pitchClassToNote(pc) {
    return NOTE_NAMES[mod12(pc)];
}

export function midiToFrequency(midiNote) {
    return 440 * Math.pow(2, (Number(midiNote) - 69) / 12);
}

export function buildChord(rootName, formulaId = "maj") {
    const rootPc = noteToPitchClass(rootName);
    const formula = CHORD_FORMULAS[formulaId];
    if (!formula) {
        throw new Error(`Unknown chord formula "${formulaId}".`);
    }

    const pitchClasses = formula.intervals.map((step) => mod12(rootPc + step));
    const notes = pitchClasses.map((pc) => pitchClassToNote(pc));
    return {
        root: pitchClassToNote(rootPc),
        rootPc,
        formulaId: formula.id,
        name: `${pitchClassToNote(rootPc)} ${formula.name}`,
        symbol: `${pitchClassToNote(rootPc)}${formula.symbol}`,
        intervals: formula.intervals.slice(),
        pitchClasses,
        notes,
    };
}

export function buildScale(rootName, scaleId = "major") {
    const rootPc = noteToPitchClass(rootName);
    const formula = SCALE_FORMULAS[scaleId];
    if (!formula) {
        throw new Error(`Unknown scale formula "${scaleId}".`);
    }

    const pitchClasses = formula.intervals.map((step) => mod12(rootPc + step));
    const notes = pitchClasses.map((pc) => pitchClassToNote(pc));
    return {
        root: pitchClassToNote(rootPc),
        rootPc,
        scaleId: formula.id,
        name: `${pitchClassToNote(rootPc)} ${formula.name}`,
        intervals: formula.intervals.slice(),
        pitchClasses,
        notes,
    };
}

export function identifyChordFromPitchClasses(inputPcs) {
    const uniquePcs = Array.from(new Set((inputPcs || []).map((pc) => mod12(pc))));
    if (uniquePcs.length < 2) {
        return [];
    }

    const inputSet = new Set(uniquePcs);
    const matches = [];

    for (let rootPc = 0; rootPc < 12; rootPc += 1) {
        for (const formula of Object.values(CHORD_FORMULAS)) {
            const chordPcs = formula.intervals.map((step) => mod12(rootPc + step));
            const chordSet = new Set(chordPcs);
            if (chordSet.size !== inputSet.size) continue;

            let exact = true;
            for (const pc of chordSet) {
                if (!inputSet.has(pc)) {
                    exact = false;
                    break;
                }
            }
            if (exact) {
                const rootName = pitchClassToNote(rootPc);
                matches.push({
                    root: rootName,
                    rootPc,
                    formulaId: formula.id,
                    name: `${rootName} ${formula.name}`,
                    symbol: `${rootName}${formula.symbol}`,
                    notes: chordPcs.map((pc) => pitchClassToNote(pc)),
                });
            }
        }
    }

    return matches;
}

export function getGuitarFretboardMap(
    activePitchClasses,
    frets = 12,
    tuning = STANDARD_GUITAR_TUNING
) {
    const activeSet = new Set((activePitchClasses || []).map((pc) => mod12(pc)));
    const safeFrets = Math.max(4, Math.min(24, Math.floor(Number(frets) || 12)));

    return tuning.map((openNote, stringIndex) => {
        const openPc = noteToPitchClass(openNote);
        const positions = [];
        for (let fret = 0; fret <= safeFrets; fret += 1) {
            const pc = mod12(openPc + fret);
            positions.push({
                fret,
                pc,
                note: pitchClassToNote(pc),
                active: activeSet.has(pc),
            });
        }
        return {
            stringIndex,
            openNote,
            openPc,
            positions,
        };
    });
}

export function getChordMidiNotes(pitchClasses, baseOctave = 4) {
    if (!Array.isArray(pitchClasses) || pitchClasses.length === 0) return [];
    const midi = [];
    let prev = (baseOctave + 1) * 12 + mod12(pitchClasses[0]);
    midi.push(prev);

    for (let i = 1; i < pitchClasses.length; i += 1) {
        let candidate = (baseOctave + 1) * 12 + mod12(pitchClasses[i]);
        while (candidate <= prev) {
            candidate += 12;
        }
        midi.push(candidate);
        prev = candidate;
    }
    return midi;
}

export function createChordPlayer(audioCtx) {
    return function playPitchClasses(pitchClasses, baseOctave = 4, durationSec = 1.0) {
        const midiNotes = getChordMidiNotes(pitchClasses, baseOctave);
        const now = audioCtx.currentTime;
        const masterGain = audioCtx.createGain();
        const level = 0.24 / Math.max(1, midiNotes.length);

        masterGain.gain.setValueAtTime(0.0001, now);
        masterGain.gain.linearRampToValueAtTime(1.0, now + 0.025);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
        masterGain.connect(audioCtx.destination);

        midiNotes.forEach((m, idx) => {
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = "triangle";
            osc.frequency.setValueAtTime(midiToFrequency(m), now + idx * 0.015);
            g.gain.setValueAtTime(level, now);
            osc.connect(g);
            g.connect(masterGain);
            osc.start(now + idx * 0.015);
            osc.stop(now + durationSec + 0.08);
        });
    };
}
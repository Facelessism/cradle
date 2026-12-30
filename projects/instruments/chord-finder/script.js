import {
    NOTE_NAMES,
    CHORD_FORMULAS,
    SCALE_FORMULAS,
    PIANO_OCTAVE_KEYS,
    buildChord,
    buildScale,
    identifyChordFromPitchClasses,
    getGuitarFretboardMap,
    pitchClassToNote,
    createChordPlayer,
} from "./musicTheory.js";

function init() {
    const modeBtns = document.querySelectorAll(".mode-tabs .chip[data-mode]");
    const playBtn = document.getElementById("play-btn");
    const clearBtn = document.getElementById("clear-btn");
    const builderControls = document.getElementById("builder-controls");
    const rootSelect = document.getElementById("root-select");
    const chordTypeWrap = document.getElementById("chord-type-wrap");
    const scaleTypeWrap = document.getElementById("scale-type-wrap");
    const chordSelect = document.getElementById("chord-select");
    const scaleSelect = document.getElementById("scale-select");
    const resultBanner = document.getElementById("result-banner");
    const notesBadge = document.getElementById("notes-badge");
    const pianoKeys = document.getElementById("piano-keys");
    const fretboard = document.getElementById("fretboard");

    if (!rootSelect || !chordSelect || !scaleSelect || !pianoKeys || !fretboard) return;

    for (const n of NOTE_NAMES) {
        const opt = document.createElement("option");
        opt.value = n;
        opt.textContent = n;
        rootSelect.appendChild(opt);
    }
    for (const c of Object.values(CHORD_FORMULAS)) {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = `${c.name} (${c.symbol || "maj"})`;
        chordSelect.appendChild(opt);
    }
    for (const s of Object.values(SCALE_FORMULAS)) {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = s.name;
        scaleSelect.appendChild(opt);
    }

    let audioCtx = null;
    let playPcs = null;
    let mode = "chord";
    let selectedPcs = new Set([0, 4, 7]);
    let activeRootPc = 0;

    function ensureAudio() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!audioCtx) {
            audioCtx = new AudioCtx();
            playPcs = createChordPlayer(audioCtx);
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => { });
        }
        return playPcs;
    }

    function renderPiano() {
        pianoKeys.replaceChildren();
        for (const k of PIANO_OCTAVE_KEYS) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "piano-key";
            if (k.sharp) btn.classList.add("is-sharp");
            if (k.pc === activeRootPc && selectedPcs.has(k.pc) && mode !== "identify") {
                btn.classList.add("is-root");
            } else if (selectedPcs.has(k.pc)) {
                btn.classList.add("is-active");
            }
            btn.textContent = k.note;
            btn.setAttribute("aria-pressed", String(selectedPcs.has(k.pc)));
            btn.addEventListener("click", () => {
                const player = ensureAudio();
                if (player) player([k.pc], 4, 0.45);
                if (mode === "identify") {
                    if (selectedPcs.has(k.pc)) selectedPcs.delete(k.pc);
                    else selectedPcs.add(k.pc);
                } else {
                    rootSelect.value = k.note;
                }
                render();
            });
            pianoKeys.appendChild(btn);
        }
    }

    function renderFretboard() {
        fretboard.replaceChildren();
        const headerRow = document.createElement("div");
        headerRow.className = "fret-row";
        const corner = document.createElement("div");
        corner.className = "fret-label";
        corner.textContent = "Str";
        headerRow.appendChild(corner);
        for (let f = 0; f <= 12; f += 1) {
            const lbl = document.createElement("div");
            lbl.className = "fret-label";
            lbl.textContent = String(f);
            headerRow.appendChild(lbl);
        }
        fretboard.appendChild(headerRow);

        const map = getGuitarFretboardMap(Array.from(selectedPcs), 12);
        for (let i = map.length - 1; i >= 0; i -= 1) {
            const str = map[i];
            const row = document.createElement("div");
            row.className = "fret-row";
            const strLbl = document.createElement("div");
            strLbl.className = "fret-label";
            strLbl.textContent = str.openNote;
            row.appendChild(strLbl);

            for (const pos of str.positions) {
                const cell = document.createElement("div");
                cell.className = "fret-cell";
                if (pos.pc === activeRootPc && pos.active && mode !== "identify") {
                    cell.classList.add("is-root");
                    cell.textContent = pos.note;
                } else if (pos.active) {
                    cell.classList.add("is-active");
                    cell.textContent = pos.note;
                } else {
                    cell.textContent = "·";
                }
                row.appendChild(cell);
            }
            fretboard.appendChild(row);
        }
    }

    function render() {
        modeBtns.forEach((btn) => btn.classList.toggle("is-active", btn.dataset.mode === mode));
        builderControls.hidden = mode === "identify";
        chordTypeWrap.hidden = mode !== "chord";
        scaleTypeWrap.hidden = mode !== "scale";

        if (mode === "chord") {
            const chord = buildChord(rootSelect.value, chordSelect.value);
            selectedPcs = new Set(chord.pitchClasses);
            activeRootPc = chord.rootPc;
            resultBanner.textContent = `${chord.symbol} — ${chord.name} (${chord.notes.join(" · ")})`;
        } else if (mode === "scale") {
            const scale = buildScale(rootSelect.value, scaleSelect.value);
            selectedPcs = new Set(scale.pitchClasses);
            activeRootPc = scale.rootPc;
            resultBanner.textContent = `${scale.name} (${scale.notes.join(" · ")})`;
        } else {
            const pcs = Array.from(selectedPcs).sort((a, b) => a - b);
            const matches = identifyChordFromPitchClasses(pcs);
            if (pcs.length < 2) {
                resultBanner.textContent = "Click at least 2 piano keys above to identify matching chords.";
            } else if (matches.length === 0) {
                resultBanner.textContent = `No exact formula match for [${pcs.map(pitchClassToNote).join(", ")}].`;
            } else {
                resultBanner.textContent = `Matches: ${matches
                    .map((m) => `${m.symbol} (${m.name})`)
                    .join("  |  ")}`;
            }
        }

        const noteNames = Array.from(selectedPcs).map((pc) => pitchClassToNote(pc));
        if (notesBadge) {
            notesBadge.textContent = `Notes: ${noteNames.length ? noteNames.join(" - ") : "—"}`;
        }

        renderPiano();
        renderFretboard();
    }

    modeBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            mode = btn.dataset.mode || "chord";
            render();
        });
    });

    rootSelect.addEventListener("change", render);
    chordSelect.addEventListener("change", render);
    scaleSelect.addEventListener("change", render);

    playBtn?.addEventListener("click", () => {
        const player = ensureAudio();
        const pcs = Array.from(selectedPcs);
        if (player && pcs.length > 0) {
            player(pcs, 4, mode === "scale" ? 1.4 : 0.95);
        }
    });

    clearBtn?.addEventListener("click", () => {
        if (mode === "identify") {
            selectedPcs = new Set();
            render();
        } else {
            mode = "identify";
            selectedPcs = new Set();
            render();
        }
    });

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
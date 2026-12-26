import {
    CIRCLE_ORDER,
    PRESET_PROGRESSIONS,
    buildDiatonicChords,
    pitchClassesToMidiVoicing,
    optimizeVoiceLeading,
    createChordSynth,
} from "./harmonyMath.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
    }
    return el;
}

function init() {
    const circleSvg = document.getElementById("circle-svg");
    const activeKeyTitle = document.getElementById("active-key-title");
    const keySigBadge = document.getElementById("key-sig-badge");
    const modeBtns = document.querySelectorAll(".chip[data-mode]");
    const seventhsToggle = document.getElementById("sevenths-toggle");
    const diatonicGrid = document.getElementById("diatonic-grid");
    const progressionStrip = document.getElementById("progression-strip");
    const playProgBtn = document.getElementById("play-prog-btn");
    const clearProgBtn = document.getElementById("clear-prog-btn");
    const voiceLeadingToggle = document.getElementById("voice-leading-toggle");
    const bpmRange = document.getElementById("bpm-range");
    const bpmVal = document.getElementById("bpm-val");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const voicingStatus = document.getElementById("voicing-status");

    if (!circleSvg || !diatonicGrid || !progressionStrip) return;

    let audioCtx = null;
    let playChord = null;
    let selectedCircleIdx = 0;
    let activeMode = "major";
    let includeSevenths = false;
    let progression = [];
    let activePlayIdx = -1;
    let playbackTimer = null;

    function ensureAudio() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        if (!audioCtx) {
            audioCtx = new AudioCtx();
            playChord = createChordSynth(audioCtx);
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => { });
        }
        return true;
    }

    function getActiveTonicPc() {
        const entry = CIRCLE_ORDER[selectedCircleIdx];
        return activeMode === "minor" ? (entry.pc + 9) % 12 : entry.pc;
    }

    function renderWheel() {
        circleSvg.replaceChildren();
        const cx = 180;
        const cy = 180;
        const outerR = 132;
        const innerR = 86;

        circleSvg.appendChild(
            createSvgEl("circle", {
                cx,
                cy,
                r: outerR + 24,
                fill: "#090e1c",
                stroke: "rgba(148,163,184,0.22)",
                "stroke-width": 1.5,
            })
        );
        circleSvg.appendChild(
            createSvgEl("circle", {
                cx,
                cy,
                r: innerR - 20,
                fill: "rgba(148,163,184,0.06)",
                stroke: "rgba(148,163,184,0.18)",
                "stroke-width": 1,
            })
        );

        const neighbors = new Set([
            selectedCircleIdx,
            (selectedCircleIdx + 11) % 12,
            (selectedCircleIdx + 1) % 12,
        ]);

        CIRCLE_ORDER.forEach((item, idx) => {
            const angle = (idx / 12) * Math.PI * 2 - Math.PI / 2;
            const mx = cx + Math.cos(angle) * outerR;
            const my = cy + Math.sin(angle) * outerR;
            const nx = cx + Math.cos(angle) * innerR;
            const ny = cy + Math.sin(angle) * innerR;

            const isSelected = idx === selectedCircleIdx;
            const isNeighbor = neighbors.has(idx);

            const gOuter = createSvgEl("g", { class: "wheel-node" });
            gOuter.appendChild(
                createSvgEl("circle", {
                    cx: mx,
                    cy: my,
                    r: isSelected ? 22 : 18,
                    fill: isSelected
                        ? "#38bdf8"
                        : isNeighbor
                            ? "rgba(56,189,248,0.22)"
                            : "rgba(15,22,41,0.9)",
                    stroke: isSelected || isNeighbor ? "#38bdf8" : "rgba(148,163,184,0.3)",
                    "stroke-width": isSelected ? 2 : 1,
                })
            );
            const tOuter = createSvgEl("text", {
                x: mx,
                y: my + 5,
                fill: isSelected ? "#082f49" : "#f8fafc",
                "font-size": 12,
                "font-weight": 700,
                "text-anchor": "middle",
            });
            tOuter.textContent = item.major;
            gOuter.appendChild(tOuter);
            gOuter.addEventListener("click", () => {
                selectedCircleIdx = idx;
                activeMode = "major";
                renderAll();
            });
            circleSvg.appendChild(gOuter);

            const gInner = createSvgEl("g", { class: "wheel-node" });
            gInner.appendChild(
                createSvgEl("circle", {
                    cx: nx,
                    cy: ny,
                    r: isSelected && activeMode === "minor" ? 17 : 14,
                    fill:
                        isSelected && activeMode === "minor"
                            ? "#38bdf8"
                            : isNeighbor
                                ? "rgba(56,189,248,0.12)"
                                : "rgba(9,14,28,0.8)",
                    stroke: isSelected ? "#38bdf8" : "rgba(148,163,184,0.22)",
                    "stroke-width": 1,
                })
            );
            const tInner = createSvgEl("text", {
                x: nx,
                y: ny + 4,
                fill: isSelected && activeMode === "minor" ? "#082f49" : "#94a3b8",
                "font-size": 10,
                "font-weight": 600,
                "text-anchor": "middle",
            });
            tInner.textContent = item.minor;
            gInner.appendChild(tInner);
            gInner.addEventListener("click", () => {
                selectedCircleIdx = idx;
                activeMode = "minor";
                renderAll();
            });
            circleSvg.appendChild(gInner);
        });

        const entry = CIRCLE_ORDER[selectedCircleIdx];
        const centerText = createSvgEl("text", {
            x: cx,
            y: cy + 6,
            fill: "#38bdf8",
            "font-size": 18,
            "font-weight": 800,
            "text-anchor": "middle",
        });
        centerText.textContent = activeMode === "minor" ? entry.minor : entry.major;
        circleSvg.appendChild(centerText);
    }

    function renderDiatonicChords() {
        const entry = CIRCLE_ORDER[selectedCircleIdx];
        const tonicPc = getActiveTonicPc();
        const chords = buildDiatonicChords(tonicPc, activeMode, includeSevenths);

        if (activeKeyTitle) {
            activeKeyTitle.textContent =
                activeMode === "minor" ? `Key of ${entry.minor} (Minor)` : `Key of ${entry.major} Major`;
        }
        if (keySigBadge) {
            keySigBadge.textContent =
                entry.signature === "0" ? "0 sharps / flats" : `Key Sig: ${entry.signature}`;
        }

        modeBtns.forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.mode === activeMode);
        });

        diatonicGrid.replaceChildren();
        for (const chord of chords) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "chord-btn";

            const rom = document.createElement("span");
            rom.className = "chord-roman";
            rom.textContent = chord.roman;

            const sym = document.createElement("span");
            sym.className = "chord-symbol";
            sym.textContent = chord.symbol;

            const notes = document.createElement("span");
            notes.className = "chord-notes";
            notes.textContent = chord.notes.join("-");

            btn.append(rom, sym, notes);
            btn.addEventListener("click", () => {
                ensureAudio();
                const prevMidi =
                    progression.length > 0 ? progression[progression.length - 1].midi : null;
                const midi =
                    voiceLeadingToggle?.checked && prevMidi
                        ? optimizeVoiceLeading(prevMidi, chord.pitchClasses, 4)
                        : pitchClassesToMidiVoicing(chord.pitchClasses, 4, 0);

                progression.push({ ...chord, midi });
                if (playChord) playChord(midi, 0.75);
                if (voicingStatus) {
                    voicingStatus.textContent = `Played ${chord.symbol} (${chord.roman}) — MIDI [${midi.join(", ")}]`;
                }
                renderProgression();
            });

            diatonicGrid.appendChild(btn);
        }
    }

    function renderProgression() {
        progressionStrip.replaceChildren();
        if (progression.length === 0) {
            const empty = document.createElement("span");
            empty.style.fontSize = "0.82rem";
            empty.style.color = "var(--text-secondary)";
            empty.textContent = "Empty progression — click a chord above or choose a preset.";
            progressionStrip.appendChild(empty);
            return;
        }

        progression.forEach((step, idx) => {
            const slot = document.createElement("div");
            slot.className = `prog-slot${idx === activePlayIdx ? " is-playing" : ""}`;
            const sym = document.createElement("strong");
            sym.textContent = step.symbol;
            const rom = document.createElement("span");
            rom.textContent = `${step.roman} • [${step.midi.join(",")}]`;
            slot.append(sym, rom);
            progressionStrip.appendChild(slot);
        });
    }

    function loadPreset(presetKey) {
        const preset = PRESET_PROGRESSIONS[presetKey];
        if (!preset) return;
        activeMode = preset.mode;
        const tonicPc = getActiveTonicPc();
        const diatonic = buildDiatonicChords(tonicPc, activeMode, includeSevenths);

        progression = [];
        let prevMidi = null;
        for (const deg of preset.degrees) {
            const chord = diatonic[deg];
            const midi =
                voiceLeadingToggle?.checked && prevMidi
                    ? optimizeVoiceLeading(prevMidi, chord.pitchClasses, 4)
                    : pitchClassesToMidiVoicing(chord.pitchClasses, 4, 0);
            progression.push({ ...chord, midi });
            prevMidi = midi;
        }
        renderAll();
    }

    function playProgression() {
        if (progression.length === 0) return;
        if (playbackTimer !== null) {
            clearTimeout(playbackTimer);
            playbackTimer = null;
        }
        ensureAudio();

        const bpm = Number(bpmRange?.value ?? 108);
        const beatMs = (60 / bpm) * 1000 * 2;
        let idx = 0;

        function tick() {
            if (idx >= progression.length) {
                activePlayIdx = -1;
                renderProgression();
                return;
            }
            activePlayIdx = idx;
            const step = progression[idx];
            if (playChord) playChord(step.midi, (beatMs / 1000) * 0.92);
            if (voicingStatus) {
                voicingStatus.textContent = `Playing ${step.symbol} (${step.roman}) — MIDI [${step.midi.join(", ")}]`;
            }
            renderProgression();
            idx += 1;
            playbackTimer = setTimeout(tick, beatMs);
        }

        tick();
    }

    function renderAll() {
        renderWheel();
        renderDiatonicChords();
        renderProgression();
    }

    modeBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            activeMode = btn.dataset.mode || "major";
            renderAll();
        });
    });

    seventhsToggle?.addEventListener("change", () => {
        includeSevenths = Boolean(seventhsToggle.checked);
        renderAll();
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => loadPreset(btn.dataset.preset));
    });

    playProgBtn?.addEventListener("click", playProgression);

    clearProgBtn?.addEventListener("click", () => {
        if (playbackTimer !== null) {
            clearTimeout(playbackTimer);
            playbackTimer = null;
        }
        progression = [];
        activePlayIdx = -1;
        renderProgression();
    });

    bpmRange?.addEventListener("input", () => {
        if (bpmVal) bpmVal.textContent = String(bpmRange.value);
    });

    loadPreset("pop");
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
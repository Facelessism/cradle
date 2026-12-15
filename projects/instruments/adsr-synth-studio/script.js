import {
    midiToFrequency,
    applyCentsDetune,
    midiToNoteName,
    validateSynthPatch,
    computeEnvelopeSvgGeometry,
} from "./synthMath.js";

const SVG_NS = "http://www.w3.org/2000/svg";

const KEY_LAYOUT = [
    { offset: 0, sharp: false, shortcut: "A" },
    { offset: 1, sharp: true, shortcut: "W" },
    { offset: 2, sharp: false, shortcut: "S" },
    { offset: 3, sharp: true, shortcut: "E" },
    { offset: 4, sharp: false, shortcut: "D" },
    { offset: 5, sharp: false, shortcut: "F" },
    { offset: 6, sharp: true, shortcut: "T" },
    { offset: 7, sharp: false, shortcut: "G" },
    { offset: 8, sharp: true, shortcut: "Y" },
    { offset: 9, sharp: false, shortcut: "H" },
    { offset: 10, sharp: true, shortcut: "U" },
    { offset: 11, sharp: false, shortcut: "J" },
    { offset: 12, sharp: false, shortcut: "K" },
    { offset: 14, sharp: false, shortcut: "L" },
];

function init() {
    const osc1WaveEl = document.getElementById("osc1-wave");
    const osc2WaveEl = document.getElementById("osc2-wave");
    const detuneRange = document.getElementById("detune-range");
    const detuneVal = document.getElementById("detune-val");
    const mixRange = document.getElementById("mix-range");
    const mixVal = document.getElementById("mix-val");
    const filterTypeEl = document.getElementById("filter-type");
    const octaveSelect = document.getElementById("octave-select");
    const cutoffRange = document.getElementById("cutoff-range");
    const cutoffVal = document.getElementById("cutoff-val");
    const resonanceRange = document.getElementById("resonance-range");
    const resonanceVal = document.getElementById("resonance-val");

    const attackRange = document.getElementById("attack-range");
    const attackVal = document.getElementById("attack-val");
    const decayRange = document.getElementById("decay-range");
    const decayVal = document.getElementById("decay-val");
    const sustainRange = document.getElementById("sustain-range");
    const sustainVal = document.getElementById("sustain-val");
    const releaseRange = document.getElementById("release-range");
    const releaseVal = document.getElementById("release-val");

    const envAreaEl = document.getElementById("env-area");
    const envLineEl = document.getElementById("env-line");
    const envNodesEl = document.getElementById("env-nodes");
    const keyboardEl = document.getElementById("piano-keyboard");
    const telemetryEl = document.getElementById("note-telemetry");

    if (!keyboardEl || !envLineEl || !envAreaEl) return;

    let audioCtx = null;
    const activeVoices = new Map();

    function ensureAudioContext() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
            if (telemetryEl) {
                telemetryEl.textContent = "Web Audio API unsupported in this browser";
            }
            return null;
        }
        if (!audioCtx) {
            audioCtx = new AudioCtx();
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => { });
        }
        return audioCtx;
    }

    function getCurrentPatch() {
        return validateSynthPatch({
            osc1Wave: osc1WaveEl?.value,
            osc2Wave: osc2WaveEl?.value,
            osc2DetuneCents: Number(detuneRange?.value ?? 7),
            oscMix: Number(mixRange?.value ?? 0.45),
            filterType: filterTypeEl?.value,
            filterCutoffHz: Number(cutoffRange?.value ?? 2600),
            filterResonance: Number(resonanceRange?.value ?? 1.8),
            adsr: {
                attack: Number(attackRange?.value ?? 0.04),
                decay: Number(decayRange?.value ?? 0.22),
                sustain: Number(sustainRange?.value ?? 0.65),
                release: Number(releaseRange?.value ?? 0.45),
            },
        });
    }

    function renderEnvelopeSvg() {
        const patch = getCurrentPatch();
        const geom = computeEnvelopeSvgGeometry(patch.adsr, {
            width: 420,
            height: 160,
            paddingX: 16,
            paddingY: 16,
        });

        envAreaEl.setAttribute("d", geom.areaPath);
        envLineEl.setAttribute("d", geom.linePath);

        if (envNodesEl) {
            envNodesEl.replaceChildren();
            for (const pt of geom.points) {
                const dot = document.createElementNS(SVG_NS, "circle");
                dot.setAttribute("cx", String(pt.x));
                dot.setAttribute("cy", String(pt.y));
                dot.setAttribute("r", "4");
                dot.setAttribute("fill", "#38bdf8");
                envNodesEl.appendChild(dot);
            }
        }
    }

    function setKeyVisualState(midiNote, active) {
        const btn = keyboardEl.querySelector(`[data-midi="${midiNote}"]`);
        if (btn) {
            btn.classList.toggle("is-active", active);
        }
    }

    function noteOn(midiNote) {
        if (activeVoices.has(midiNote)) return;
        const ctx = ensureAudioContext();
        const freq = midiToFrequency(midiNote);
        const noteName = midiToNoteName(midiNote);

        setKeyVisualState(midiNote, true);
        if (telemetryEl) {
            telemetryEl.textContent = `${noteName} (MIDI ${midiNote}) • ${freq.toFixed(2)} Hz`;
        }

        if (!ctx) return;

        const patch = getCurrentPatch();
        const now = ctx.currentTime;

        const osc1 = ctx.createOscillator();
        osc1.type = patch.osc1Wave;
        osc1.frequency.setValueAtTime(freq, now);

        const osc2 = ctx.createOscillator();
        osc2.type = patch.osc2Wave;
        osc2.frequency.setValueAtTime(
            applyCentsDetune(freq, patch.osc2DetuneCents),
            now
        );

        const gain1 = ctx.createGain();
        gain1.gain.setValueAtTime(1 - patch.oscMix, now);

        const gain2 = ctx.createGain();
        gain2.gain.setValueAtTime(patch.oscMix, now);

        const filter = ctx.createBiquadFilter();
        filter.type = patch.filterType;
        filter.frequency.setValueAtTime(patch.filterCutoffHz, now);
        filter.Q.setValueAtTime(patch.filterResonance, now);

        const envGain = ctx.createGain();
        const peakGain = patch.masterGain;
        const sustainLevel = Math.max(0.0001, peakGain * patch.adsr.sustain);

        envGain.gain.setValueAtTime(0.0001, now);
        envGain.gain.linearRampToValueAtTime(peakGain, now + patch.adsr.attack);
        envGain.gain.exponentialRampToValueAtTime(
            sustainLevel,
            now + patch.adsr.attack + patch.adsr.decay
        );

        osc1.connect(gain1);
        osc2.connect(gain2);
        gain1.connect(filter);
        gain2.connect(filter);
        filter.connect(envGain);
        envGain.connect(ctx.destination);

        osc1.start(now);
        osc2.start(now);

        activeVoices.set(midiNote, { osc1, osc2, envGain, patch });
    }

    function noteOff(midiNote) {
        setKeyVisualState(midiNote, false);
        const voice = activeVoices.get(midiNote);
        if (!voice || !audioCtx) return;

        activeVoices.delete(midiNote);
        const now = audioCtx.currentTime;
        const releaseSec = voice.patch.adsr.release;

        voice.envGain.gain.cancelScheduledValues(now);
        voice.envGain.gain.setValueAtTime(
            Math.max(0.0001, voice.envGain.gain.value),
            now
        );
        voice.envGain.gain.exponentialRampToValueAtTime(0.0001, now + releaseSec);

        const stopAt = now + releaseSec + 0.03;
        voice.osc1.stop(stopAt);
        voice.osc2.stop(stopAt);
    }

    function buildKeyboard() {
        keyboardEl.replaceChildren();
        const octave = Number(octaveSelect?.value ?? 4);
        const baseMidi = (octave + 1) * 12;

        for (const item of KEY_LAYOUT) {
            const midi = baseMidi + item.offset;
            const name = midiToNoteName(midi);

            const keyBtn = document.createElement("button");
            keyBtn.type = "button";
            keyBtn.className = `piano-key${item.sharp ? " is-sharp" : ""}`;
            keyBtn.dataset.midi = String(midi);
            keyBtn.dataset.shortcut = item.shortcut;
            keyBtn.setAttribute("aria-label", `${name} key (${item.shortcut})`);

            const noteSpan = document.createElement("span");
            noteSpan.textContent = name;
            const shortcutSpan = document.createElement("span");
            shortcutSpan.className = "key-shortcut";
            shortcutSpan.textContent = item.shortcut;

            keyBtn.append(noteSpan, shortcutSpan);

            keyBtn.addEventListener("pointerdown", (e) => {
                e.preventDefault();
                noteOn(midi);
            });
            keyBtn.addEventListener("pointerup", () => noteOff(midi));
            keyBtn.addEventListener("pointerleave", () => noteOff(midi));
            keyBtn.addEventListener("pointercancel", () => noteOff(midi));

            keyboardEl.appendChild(keyBtn);
        }
    }

    window.addEventListener("keydown", (e) => {
        if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
            return;
        }
        const pressed = e.key.toUpperCase();
        const match = KEY_LAYOUT.find((k) => k.shortcut === pressed);
        if (!match) return;
        const octave = Number(octaveSelect?.value ?? 4);
        const midi = (octave + 1) * 12 + match.offset;
        noteOn(midi);
    });

    window.addEventListener("keyup", (e) => {
        const released = e.key.toUpperCase();
        const match = KEY_LAYOUT.find((k) => k.shortcut === released);
        if (!match) return;
        const octave = Number(octaveSelect?.value ?? 4);
        const midi = (octave + 1) * 12 + match.offset;
        noteOff(midi);
    });

    detuneRange?.addEventListener("input", () => {
        const val = Number(detuneRange.value);
        if (detuneVal) detuneVal.textContent = `${val >= 0 ? "+" : ""}${val} cents`;
    });

    mixRange?.addEventListener("input", () => {
        if (mixVal) mixVal.textContent = `${Math.round(Number(mixRange.value) * 100)}%`;
    });

    cutoffRange?.addEventListener("input", () => {
        if (cutoffVal) cutoffVal.textContent = `${cutoffRange.value} Hz`;
    });

    resonanceRange?.addEventListener("input", () => {
        if (resonanceVal) resonanceVal.textContent = Number(resonanceRange.value).toFixed(1);
    });

    attackRange?.addEventListener("input", () => {
        if (attackVal) attackVal.textContent = `${Number(attackRange.value).toFixed(2)}s`;
        renderEnvelopeSvg();
    });

    decayRange?.addEventListener("input", () => {
        if (decayVal) decayVal.textContent = `${Number(decayRange.value).toFixed(2)}s`;
        renderEnvelopeSvg();
    });

    sustainRange?.addEventListener("input", () => {
        if (sustainVal) sustainVal.textContent = `${Math.round(Number(sustainRange.value) * 100)}%`;
        renderEnvelopeSvg();
    });

    releaseRange?.addEventListener("input", () => {
        if (releaseVal) releaseVal.textContent = `${Number(releaseRange.value).toFixed(2)}s`;
        renderEnvelopeSvg();
    });

    octaveSelect?.addEventListener("change", () => {
        for (const midi of [...activeVoices.keys()]) {
            noteOff(midi);
        }
        buildKeyboard();
    });

    buildKeyboard();
    renderEnvelopeSvg();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
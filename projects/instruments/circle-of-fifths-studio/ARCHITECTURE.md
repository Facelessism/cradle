# Chord Progression & Circle of Fifths Studio — Architecture

## Goal

Provide an offline music-theory studio featuring an interactive SVG Circle of Fifths wheel, diatonic major/minor triad and seventh chord builders, voice-leading inversion optimization, and polyphonic Web Audio chord playback.

## Folder Structure

```text
projects/instruments/circle-of-fifths-studio/
├── ARCHITECTURE.md   # Pitch-class arithmetic, diatonic chord logic, and voice-leading rules
├── harmonyMath.js    # Pure interval engine, chord builder, voice-leading inverter, and synth
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and SVG wheel
├── script.js         # Wheel renderer, diatonic palette, progression player, and BPM controls
└── style.css         # Responsive light/dark theme styling using Cradle tokens
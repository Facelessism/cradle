# Polyphonic Synthesizer & ADSR Envelope Studio — Architecture

## Goal

Provide a polyphonic Web Audio API synthesizer featuring dual detunable oscillators, selectable resonant biquad filters, an interactive SVG ADSR envelope visualizer, and computer-keyboard playable octaves.

## Folder Structure

```text
projects/instruments/adsr-synth-studio/
├── ARCHITECTURE.md   # Equal-temperament pitch math, ADSR geometry, and Web Audio voice graph
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and piano keyboard
├── script.js         # Polyphonic Web Audio voice manager, SVG updater, and keyboard/pointer handler
├── style.css         # Responsive light/dark theme styling using Cradle tokens
└── synthMath.js      # Pure MIDI-to-frequency converter, parameter validator, and SVG envelope builder
```

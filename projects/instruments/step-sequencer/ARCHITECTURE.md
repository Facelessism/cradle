# 16-Step Web Audio Drum & Bass Sequencer — Architecture

## Goal

Provide an offline, zero-dependency 4-track, 16-step drum and bass sequencer synthesized natively via the Web Audio API with tempo (BPM), swing percentage, and one-click groove presets.

## Folder Structure

```text
projects/instruments/step-sequencer/
├── ARCHITECTURE.md   # Web Audio synthesis design, swing timing math, and preset patterns
├── audioSynth.js     # Synthesized Kick/Snare/Hi-Hat/Bass voices, presets, and swing clock
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and pads
├── script.js         # Interactive 4x16 grid controller, transport loop, and audio preview
└── style.css         # Responsive light/dark theme styling using Cradle tokens
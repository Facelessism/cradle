# Drum Machine & Euclidean Rhythm Sequencer — Architecture

## Goal

Provide a browser-native polyrhythmic drum machine powered by Bjorklund's Euclidean rhythm algorithm `E(k, n)`, per-track phase rotation, BPM/swing scheduling, and 4 zero-dependency Web Audio synthesized percussion voices.

## Folder Structure

```text
projects/instruments/euclidean-rhythm-studio/
├── ARCHITECTURE.md   # Bjorklund algorithm, rotation math, and Web Audio synthesis voices
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and transport
├── rhythmEngine.js   # Pure Euclidean generator, rotator, timing math, and drum synthesizer
├── script.js         # Step scheduler loop, live track controls, and playhead highlighter
└── style.css         # Responsive light/dark theme styling using Cradle tokens
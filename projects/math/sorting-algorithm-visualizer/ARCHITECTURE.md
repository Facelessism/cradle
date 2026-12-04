# Sorting Algorithm Visualizer — Architecture

## Goal

Provide a deterministic, step-by-step interactive sorting visualizer covering Bubble, Selection, Insertion, Merge, Quick, and Heap Sort with full pause, speed adjustment, timeline scrubbing, and single-step forward/backward controls.

## Folder Structure

```text
projects/math/sorting-algorithm-visualizer/
├── ARCHITECTURE.md   # Generator frame model and playback architecture
├── algorithms.js     # Pure ES6 generator functions yielding immutable frame snapshots
├── index.html        # Accessible UI with transport controls, scrubber, and Back to Home link
├── script.js         # Timeline controller, DOM bar renderer, and Web Audio synthesizer
└── style.css         # Responsive light/dark theme styling using Cradle tokens
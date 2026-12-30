# Conway's Game of Life Lab — Architecture

## Goal

Provide an offline, zero-dependency cellular-automata playground supporting Conway's Life (B3/S23), HighLife (B36/S23), Seeds (B2/S), and Day & Night rulesets, toroidal or bounded edges, classic pattern stamps, and live generation metrics.

## Folder Structure

```text
projects/games/game-of-life/
├── ARCHITECTURE.md   # Rulesets, immutable grid stepper, and telemetry design
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and canvas
├── lifeEngine.js     # Pure Uint8Array grid, ruleset stepper, pattern stamps, and FNV hash
├── script.js         # Canvas renderer, pointer painting, playback loop, and KPI updates
└── style.css         # Responsive light/dark theme styling using Cradle tokens
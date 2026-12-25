# Conway's Game of Life & Cellular Automata Lab — Architecture

## Goal

Provide a fast, typed-array cellular automata simulation engine supporting Conway's Game of Life, HighLife, Seeds, Day & Night, custom `Bxxx/Sxxx` rule strings, Run-Length Encoded (RLE) pattern decoding, and selectable toroidal or bounded grid topologies.

## Folder Structure

```text
projects/games/cellular-automata-lab/
├── ARCHITECTURE.md   # Double-buffered Uint8Array engine and RLE decoder design
├── automataGrid.js   # Pure Uint8Array cellular simulation engine, rule parser, and RLE decoder
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and RLE controls
├── script.js         # Canvas lattice renderer, pointer drawing, and population sparkline
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

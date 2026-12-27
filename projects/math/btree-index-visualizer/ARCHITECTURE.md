# B-Tree & B+ Tree Balanced Index Visualizer — Architecture

## Goal

Provide an offline database-internals visualizer that animates key insertions, node splits, median promotions, point lookups, and leaf-linked range scans on configurable-order B-Trees and B+ Trees rendered as interactive SVG diagrams.

## Folder Structure

```text
projects/math/btree-index-visualizer/
├── ARCHITECTURE.md   # B-Tree / B+ Tree split propagation, leaf linking, and layout algorithm
├── btreeEngine.js    # Pure immutable insertion, split-snapshot, search, and SVG layout engine
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and SVG canvas
├── script.js         # Step-snapshot playback controller, search/range highlighters, and SVG view
└── style.css         # Responsive light/dark theme styling using Cradle tokens
# SVG Path Command Inspector & Optimizer — Architecture

## Goal

Provide an offline vector-graphics utility that tokenizes raw SVG `d="..."` path strings, normalizes relative commands to absolute coordinates, visualizes anchor points and Bezier control handles, computes tight bounding boxes, and rounds/compacts path coordinates.

## Folder Structure

```text
projects/editor/svg-path-inspector/
├── ARCHITECTURE.md   # Tokenizer, relative-to-absolute normalization, and bounding-box math
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and SVG stage
├── pathParser.js     # Pure SVG path lexer, normalizer, serializer, and bounding-box module
├── script.js         # Live SVG preview renderer, control handle overlay, and command table
└── style.css         # Responsive light/dark theme styling using Cradle tokens
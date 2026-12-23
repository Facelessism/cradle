# Sokoban Warehouse Logic Puzzle & Deadlock Detector — Architecture

## Goal

Provide an interactive Sokoban warehouse puzzle game featuring an ASCII level parser, an immutable move/push reducer with infinite undo/redo snapshots, static corner-deadlock analysis, and isolated progress persistence under `cradle:sokoban-warehouse:state`.

## Folder Structure

```text
projects/games/sokoban-warehouse/
├── ARCHITECTURE.md    # Level parser specification, reducer semantics, and deadlock rules
├── index.html         # Semantic HTML UI with theme toggle, Back to Home link, and D-pad controls
├── script.js          # Board renderer, keyboard/D-pad dispatcher, and undo/redo history manager
├── sokobanEngine.js   # Pure ASCII map parser, immutable move reducer, deadlock analyzer, and store
└── style.css          # Responsive light/dark theme styling using Cradle tokens
```

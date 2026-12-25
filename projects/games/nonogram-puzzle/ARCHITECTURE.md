# Nonogram (Picross) Logic Puzzle Game — Architecture

## Goal

Provide an interactive Nonogram (Picross) logic puzzle game supporting `5×5`, `10×10`, and `15×15` grids, automatic run-length clue extraction, independent row and column satisfaction checking, Mark-X cell flagging, procedural symmetric puzzle generation, and isolated progress persistence under `cradle:nonogram-puzzle:state`.

## Folder Structure

```text
projects/games/nonogram-puzzle/
├── ARCHITECTURE.md     # Clue derivation, validation rules, and storage namespace
├── index.html          # Semantic HTML layout with theme toggle and Back to Home link
├── nonogramEngine.js   # Pure clue extractor, board validator, puzzle generator, and scoped store
├── script.js           # Interactive grid renderer, drag-to-paint controller, and tool switcher
└── style.css           # Responsive light/dark theme styling with 5-cell subgrid dividers
```

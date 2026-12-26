# 2048 Sliding Tile Mechanics & Undo Engine — Architecture

## Goal

Provide an accessible, zero-dependency 2048 puzzle game powered by an immutable 4×4 matrix slide-and-merge reducer, transpose/reverse directional adapter, seeded tile spawner, move-availability deadlock detector, and scoped persistence under `cradle:tile-merge-2048:state`.

## Folder Structure

```text
projects/games/tile-merge-2048/
├── ARCHITECTURE.md   # Matrix slide-and-merge reducer, seeded PRNG, and storage schema
├── boardEngine.js    # Pure immutable 4x4 board reducer, spawner, detector, and scoped store
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and 4x4 grid
├── script.js         # Keyboard/swipe input handler, undo action, and grid renderer
└── style.css         # Responsive light/dark theme styling using Cradle tokens
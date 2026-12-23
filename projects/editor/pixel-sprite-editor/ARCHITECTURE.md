# Pixel-Art Sprite & Tilemap Sheet Editor — Architecture

## Goal

Provide an offline browser pixel-art editor supporting `8×8`, `16×16`, and `32×32` sprite matrices, non-recursive scanline flood fill, live X/Y symmetry mirroring, multi-frame animation playback, horizontal PNG sprite-sheet + JSON atlas packing, and scoped `localStorage` persistence under `cradle:pixel-sprite-editor:state`.

## Folder Structure

```text
projects/editor/pixel-sprite-editor/
├── ARCHITECTURE.md   # Immutable pixel buffer operations, flood fill, and storage namespace
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and pixel canvas
├── script.js         # Pointer drawing controller, undo/redo history, animation preview, and exporters
├── spriteBuffer.js   # Pure immutable pixel buffer, scanline flood-fill, sprite packer, and scoped store
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

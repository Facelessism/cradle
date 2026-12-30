# SVG Path & Bézier Editor — Architecture

## Goal

Provide an offline vector-curve editor where users drag cubic Bézier anchor points and control handles on an SVG canvas, toggle closed loops (`Z`), inspect arc-length estimates, and copy clean `d="..."` path strings.

## Folder Structure

```text
projects/editor/svg-path-editor/
├── ARCHITECTURE.md   # Cubic Bezier evaluation, de Casteljau subdivision, and path export
├── bezierMath.js     # Pure cubic Bezier evaluator, splitter, bounds, and d-string serializer
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and SVG stage
├── script.js         # Pointer-drag handler for anchors/handles and live path serialization
└── style.css         # Responsive light/dark theme styling using Cradle tokens
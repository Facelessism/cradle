# SVG Path & Bezier Curve Playground — Architecture

## Goal

Provide an interactive browser-based vector path editor where users manipulate anchor points and quadratic/cubic Bezier handles on a snap-to-grid canvas, inspect smooth reflection tangents, and export auto-fitted `<svg>` snippets.

## Folder Structure

```text
projects/editor/svg-bezier-playground/
├── ARCHITECTURE.md   # Geometry pipeline, handle reflection math, and structure
├── index.html        # Semantic HTML layout with theme toggle and Back to Home link
├── pathBuilder.js    # Pure coordinate-snapping, path serializer, and viewBox auto-fitter
├── script.js         # Pointer drag controller, SVG handle renderer, and clipboard export
└── style.css         # Responsive light/dark theme styling using Cradle tokens
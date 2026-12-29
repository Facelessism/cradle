# Bézier Curve & Easing Function Studio — Architecture

## Goal

Provide an offline motion-design studio for crafting CSS `cubic-bezier(x1, y1, x2, y2)` easing curves with draggable SVG control handles, exact Newton-Raphson `y(x)` evaluation, live Web Animations API comparison, and copyable CSS/JS snippets.

## Folder Structure

```text
projects/editor/cubic-bezier-studio/
├── ARCHITECTURE.md   # Cubic Bezier math, Newton-Raphson solver, and export design
├── easingMath.js     # Pure cubic Bezier evaluator, Newton-Raphson x(t) solver, and presets
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and SVG graph
├── script.js         # Pointer-drag handle controller, animation preview, and snippet exporters
└── style.css         # Responsive light/dark theme styling using Cradle tokens
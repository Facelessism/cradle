# Project Architecture — SVG Path & Bezier Curve Playground

---

## Overview

SVG Path & Bezier Curve Playground is an interactive browser-based vector path editor where users manipulate anchor points and quadratic/cubic Bezier control handles on a snap-to-grid SVG canvas, inspect smooth tangent reflections, and export auto-fitted `<svg>` code snippets.

---

## Purpose & Goals

- Provide direct visual manipulation of SVG `M`, `L`, `Q`, `C`, and `Z` path commands
- Offer deterministic coordinate snapping, tangent handle reflection, and bounding-box `viewBox` fitting
- Export clean, self-contained `<svg>` markup ready for web icons and illustrations

---

## Folder Structure

```text
projects/editor/svg-bezier-playground/
├── ARCHITECTURE.md   # Geometry pipeline, handle reflection math, and structure
├── assets/
│   └── favicon.svg   # Project icon asset
├── index.html        # Semantic HTML layout with theme toggle and Back to Home link
├── pathBuilder.js    # Pure coordinate-snapping, path serializer, and viewBox auto-fitter
├── script.js         # Pointer drag controller, SVG handle renderer, and clipboard export
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

---

## System / Project Architecture Overview

`pathBuilder.js` owns pure geometry state, coordinate quantization, tangent handle reflection, path string serialization (`d="..."`), and `viewBox` calculation. `script.js` maps pointer events on the SVG stage in `index.html` to anchor/handle mutations, re-rendering guides and live SVG output panels.

---

## Component Breakdown

| File             | Responsibility                                                           |
| ---------------- | ------------------------------------------------------------------------ |
| `index.html`     | SVG editing canvas, toolbar controls, code output preview, and shared UI |
| `style.css`      | Grid backdrop, handle styling, inspector panel, and theme styling        |
| `pathBuilder.js` | Pure SVG path serializer, grid snapper, handle reflection, viewBox math  |
| `script.js`      | Pointer drag listeners, SVG node/guide overlays, and clipboard copy      |

---

## Data Flow / Execution Flow

```text
User drags anchor or control handle on SVG canvas
        ↓
script.js maps client pointer coordinates into SVG viewBox coordinates
        ↓
pathBuilder.js snaps coordinates and optionally mirrors opposing cubic handle
        ↓
pathBuilder generates serialized path string and updated tight viewBox
        ↓
script.js re-renders curve, control guides, and exportable <svg> markup
```

---

## Key Features

- Interactive dragging of anchors and quadratic/cubic Bezier control handles
- Snap-to-grid precision toggle and optional closed-path (`Z`) mode
- Tight `viewBox` auto-fitting and one-click SVG snippet copy
- Cradle light/dark theme toggle and `BackToHome` navigation

---

## Technologies Used

| Technology         | Purpose                                                    |
| ------------------ | ---------------------------------------------------------- |
| HTML5 & SVG        | Vector editing surface, guide overlays, and form controls  |
| CSS3               | Responsive workspace split layout and theme variables      |
| Vanilla JavaScript | Pointer geometry transforms, path serialization, DOM state |

---

## File Responsibilities

- **`index.html`**: Defines canvas stage, grid/close/fill controls, snippet preview, and Cradle UI script tags.
- **`pathBuilder.js`**: Provides pure functions for snapping points, computing bounding boxes, and emitting SVG path data.
- **`script.js`**: Tracks active dragged handles, updates guide lines, and handles copy/reset toolbar actions.
- **`style.css`**: Styles editor sidebars, crisp grid backgrounds, and control handle states.

---

## Design Decisions

- **Client-Coordinate Transform via `getScreenCTM().inverse()`**: Ensures dragged handles remain pixel-accurate regardless of CSS scaling or container aspect ratio.
- **Zero-Dependency Geometry Module**: Isolating `pathBuilder.js` keeps path serialization easily unit-testable.

---

## Dependencies

None (uses native SVG DOM APIs and Cradle shared UI components).

---

## Future Improvements

- Multi-subpath editing (`M ... M ...`) and Boolean path union/difference helpers
- Import existing SVG path `d` strings back into editable handles

---

## Known Limitations

- Supports single continuous path editing (`M` through `C`/`Q`/`L`/`Z`); multi-contour compound paths are not currently parsed.

---

## Development Notes

- Serve locally (`npm run dev`) so Cradle's shared stylesheet and navigation scripts resolve consistently.

---

## License & Attribution

- **Project License:** MIT
- **Third-Party Assets:** None.

---

## References

- [MDN Web Docs — SVG Paths](https://developer.mozilla.org/en-US/docs/Web/SVG/Tutorial/Paths)
- [W3C SVG 2 Path Specification](https://svgwg.org/svg2-draft/paths.html)

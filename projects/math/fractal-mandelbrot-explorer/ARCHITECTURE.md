# Project Architecture — Fractal & Mandelbrot Explorer

---

## Overview

Fractal & Mandelbrot Explorer renders interactive, high-iteration Mandelbrot and Julia sets on the complex plane, streaming progressive scanline bands from an isolated module Web Worker (`fractalWorker.js`) onto HTML5 `<canvas>` with seamless main-thread `requestAnimationFrame` fallback.

---

## Purpose & Goals

- Deliver smooth complex-plane pan/zoom exploration without blocking the browser UI thread
- Offload escape-time iteration loops and RGBA palette mapping to a same-origin Web Worker
- Provide multiple mathematical color palettes, Julia set parameter exploration, and bookmark presets
- Fall back gracefully to cooperative `requestAnimationFrame` chunks when Workers are unavailable

---

## Folder Structure

```text
projects/math/fractal-mandelbrot-explorer/
├── ARCHITECTURE.md   # Worker pipeline, complex-plane math, and fallback architecture
├── assets/
│   └── favicon.svg   # Project icon asset
├── fractalMath.js    # Pure escape-time mathematics, coordinate mapping, and color palettes
├── fractalWorker.js  # Module Web Worker streaming transferable RGBA scanline bands
├── index.html        # Semantic UI with theme toggle, Back to Home link, and viewport telemetry
├── script.js         # Pan/zoom controller, Worker lifecycle, and requestAnimationFrame fallback
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

---

## System / Project Architecture Overview

`fractalMath.js` is shared across both `fractalWorker.js` and main-thread fallback execution in `script.js`. When viewport pan, zoom, palette, or max-iteration parameters change in `index.html`, `script.js` dispatches a render job ID to `fractalWorker.js` using transferable `ArrayBuffer` scanline slices so the canvas updates progressively while stale frames are canceled cleanly.

---

## Component Breakdown

| File               | Responsibility                                                            |
| ------------------ | ------------------------------------------------------------------------- |
| `index.html`       | Canvas viewport, fractal/palette controls, telemetry readout, shared UI   |
| `style.css`        | Full-viewport canvas framing, glassmorphic toolbar, and theme variables   |
| `fractalMath.js`   | Pure smooth escape-time formulas, complex coordinate transforms, palettes |
| `fractalWorker.js` | Module Worker rendering scanline strips and posting transferable buffers  |
| `script.js`        | Pointer pan/zoom gestures, Worker orchestration, and `rAF` fallback       |

---

## Data Flow / Execution Flow

```text
User drags/zooms canvas or updates palette/iteration controls
        ↓
script.js increments active renderId and posts viewport config to fractalWorker.js
        ↓
fractalWorker.js imports fractalMath.js and computes scanline bands
        ↓
Worker transfers RGBA Uint8ClampedArray buffer slice back to main thread
        ↓
script.js draws ImageData bands onto canvas and updates zoom telemetry
```

---

## Key Features

- Mandelbrot and interactive Julia set modes with adjustable `maxIterations`
- Same-origin module Web Worker (`./fractalWorker.js`) registered in `data/worker-integrity.json`
- Progressive transferable scanline streaming with automatic main-thread `rAF` fallback
- Presets, color palettes, Cradle theme support, and `BackToHome` navigation

---

## Technologies Used

| Technology         | Purpose                                                       |
| ------------------ | ------------------------------------------------------------- |
| HTML5 `<canvas>`   | Progressive `ImageData` rendering surface                     |
| CSS3               | Responsive canvas layout, inspector HUD, and theme tokens     |
| Vanilla JavaScript | ES6 module Web Worker, transferable typed arrays, pan/zoom UI |

---

## File Responsibilities

- **`index.html`**: Defines canvas container, control sidebar, coordinate telemetry badges, and shared Cradle UI links.
- **`fractalMath.js`**: Implements smooth coloring, Mandelbrot/Julia escape-time math, and RGB palette ramps.
- **`fractalWorker.js`**: Executes scanline computation off-thread and transfers pixel buffers cleanly.
- **`script.js`**: Manages pointer/wheel/keyboard navigation, Worker message passing, and fallback batching.
- **`style.css`**: Styles responsive sidebars, dark backdrop framing, and Cradle action buttons.

---

## Design Decisions

- **Static Same-Origin Worker Literal**: Instantiating `new Worker("./fractalWorker.js", { type: "module" })` with SHA-256 verification satisfies Cradle's strict worker-integrity policy.
- **Render Generation Cancellation**: Incrementing `renderId` cancels obsolete scanlines immediately during rapid zoom gestures.

---

## Dependencies

None (uses native Web Workers, HTML5 Canvas, and Cradle shared UI components).

---

## Future Improvements

- Perturbation theory arbitrary-precision arithmetic beyond IEEE-754 `double` limits
- Export high-DPI PNG snapshots with embedded complex coordinate captions

---

## Known Limitations

- Standard 64-bit IEEE-754 floating-point precision begins quantizing pixels beyond roughly `10^13` zoom magnification.

---

## Development Notes

- Run `npm run dev` before testing module Web Workers (`file://` blocks ES module workers under CORS).
- Re-run `node scripts/validate-worker-integrity.js --update` whenever `fractalWorker.js` changes.

---

## License & Attribution

- **Project License:** MIT
- **Third-Party Assets:** None.

---

## References

- [MDN Web Docs — Web Workers API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API)
- [Smooth Shading of the Mandelbrot Set](https://iquilezles.org/articles/msetsmooth/)

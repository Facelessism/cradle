# Fractal & Mandelbrot Explorer — Architecture

## Goal

Render interactive, high-iteration Mandelbrot and Julia sets on the complex plane with progressive scanline offloading to a Web Worker and seamless main-thread fallback.

## Folder Structure

```text
projects/math/fractal-mandelbrot-explorer/
├── ARCHITECTURE.md   # Worker pipeline, complex-plane math, and fallback architecture
├── fractalMath.js    # Pure escape-time mathematics, coordinate mapping, and color palettes
├── fractalWorker.js  # Module Web Worker streaming transferable RGBA scanline bands
├── index.html        # Semantic UI with theme toggle, Back to Home link, and viewport telemetry
├── script.js         # Pan/zoom controller, Worker lifecycle, and requestAnimationFrame fallback
└── style.css         # Responsive light/dark theme styling using Cradle tokens
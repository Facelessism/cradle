# Polynomial Root Finder & Newton Fractal Basin Explorer — Architecture

## Goal

Provide an interactive numerical analysis laboratory that solves complex polynomial equations $P(z) = 0$ via simultaneous Durand-Kerner root iteration, plots complex-plane Newton fractal basins of attraction, and traces individual iteration orbits on click.

## Folder Structure

```text
projects/math/newton-basin-explorer/
├── ARCHITECTURE.md     # Complex polynomial arithmetic, Durand-Kerner solver, and basin rendering
├── index.html          # Semantic HTML UI with theme toggle, Back to Home link, and root inspector
├── polynomialMath.js   # Pure complex Horner evaluator, derivative calculator, and root solver
├── script.js           # Basin pixel buffer painter, zoom controller, and interactive orbit tracer
└── style.css           # Responsive light/dark theme styling using Cradle tokens
```

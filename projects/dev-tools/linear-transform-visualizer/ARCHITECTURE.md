# Matrix & Linear Transformation Visualizer — Architecture

## Goal

Provide an interactive linear algebra laboratory for 2×2 and 3×3 matrices that visualizes basis vector warping, determinant area/volume scaling, real/complex eigenvalues, eigenvectors, matrix inverses, and smooth linear interpolation frames from the Identity matrix.

## Folder Structure

```text
projects/math/linear-transform-visualizer/
├── ARCHITECTURE.md   # Linear algebra solver and canvas projection pipeline
├── index.html        # Accessible UI with theme toggle, Back to Home link, and matrix inputs
├── matrixMath.js     # Pure 2x2 and 3x3 determinant, inverse, rank, eigen, and interpolation engine
├── script.js         # Canvas 2D/3D isometric renderer, animation controller, and preset bindings
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

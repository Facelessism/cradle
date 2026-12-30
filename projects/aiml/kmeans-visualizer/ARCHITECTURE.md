# K-Means Clustering Visualizer — Architecture

## Goal

Provide an offline, zero-dependency 2D clustering playground where users compare K-Means++ and random centroid initialization, add custom points by clicking the scatter plot, step through assignment/update iterations, and observe inertia (SSE) convergence.

## Folder Structure

```text
projects/aiml/kmeans-visualizer/
├── ARCHITECTURE.md   # K-Means / K-Means++ algorithm and convergence notes
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and canvas
├── kmeansEngine.js   # Pure seeded dataset generator, K-Means++ init, and step reducer
├── script.js         # Canvas scatter renderer, auto-run timer, and interactive point adder
└── style.css         # Responsive light/dark theme styling using Cradle tokens
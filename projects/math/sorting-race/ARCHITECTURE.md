# Sorting Algorithm Race — Architecture

## Goal

Provide an offline, zero-dependency sorting visualizer that races Bubble Sort, Insertion Sort, Merge Sort, and Quick Sort side-by-side on identical deterministic datasets while counting comparisons and swaps/writes.

## Folder Structure

```text
projects/math/sorting-race/
├── ARCHITECTURE.md    # Deterministic tracing model and algorithm comparison notes
├── index.html         # Semantic HTML UI with theme toggle, Back to Home link, and lanes
├── script.js          # RequestAnimationFrame race scheduler and bar renderer
├── sortAlgorithms.js  # Pure dataset generator and step-trace sorting implementations
└── style.css          # Responsive light/dark theme styling using Cradle tokens
# Bloom Filter & False-Positive Rate Lab — Architecture

## Goal

Provide an offline probabilistic-membership visualizer where users tune bit-array size `m` and hash count `k`, insert and query strings, inspect bit collisions on a live grid, solve optimal `(m, k)` parameters, and compare empirical vs. theoretical false-positive rates.

## Folder Structure

```text
projects/aiml/bloom-filter-lab/
├── ARCHITECTURE.md   # Double-hashing scheme, optimal (m, k) formulas, and FPR bounds
├── bloomEngine.js    # Pure Uint8Array bitset Bloom filter, solver, and FPR estimator
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and bit grid
├── script.js         # Live bit-grid renderer, probe verifier, and solver controller
└── style.css         # Responsive light/dark theme styling using Cradle tokens
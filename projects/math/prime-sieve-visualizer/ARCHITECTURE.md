# Prime Factorization & Sieve Visualizer — Architecture

## Goal

Provide an interactive number-theory visualization tool demonstrating the Sieve of Eratosthenes elimination steps, canonical prime factorization exponents, Euler's totient function $\varphi(n)$, deterministic Miller-Rabin primality testing, and Euclidean GCD/LCM calculation.

## Folder Structure

```text
projects/math/prime-sieve-visualizer/
├── ARCHITECTURE.md   # Number theory algorithms and snapshot design
├── index.html        # Semantic HTML UI with theme toggle and Back to Home link
├── numberTheory.js   # Pure sieve snapshot builder, factorization, totient, Miller-Rabin, and GCD/LCM
├── script.js         # Interactive sieve grid controller and calculator bindings
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

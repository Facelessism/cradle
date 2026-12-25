# Finite Automaton (DFA / NFA) State Machine Builder — Architecture

## Goal

Provide an interactive formal automata workbench supporting Deterministic Finite Automata (DFA), Nondeterministic Finite Automata (NFA), and $\epsilon$-NFAs with step-by-step trace inspection, formal transition tables, and subset construction (NFA-to-DFA conversion).

## Folder Structure

```text
projects/math/finite-automaton-builder/
├── ARCHITECTURE.md     # Formal automata semantics and subset construction pipeline
├── automataEngine.js   # Pure epsilon-closure, simulation trace, and powerset construction engine
├── index.html          # Accessible UI with theme toggle, Back to Home link, and 5-tuple editor
├── script.js           # SVG state diagram renderer, trace stepper, and preset controller
└── style.css           # Responsive light/dark theme styling using Cradle tokens
```

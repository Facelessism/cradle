# Regex Golf — Architecture

## Goal

Provide an offline, zero-dependency regular-expression puzzle game where players write the shortest pattern that matches every target string and rejects every decoy string across 6 curated levels.

## Folder Structure

```text
projects/games/regex-golf/
├── ARCHITECTURE.md   # Level schema, evaluation rules, and par-scoring design
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and lists
├── levels.js         # Pure level definitions, regex compiler, and attempt evaluator
├── script.js         # Level switcher, live pass/fail list renderer, and hint toggle
└── style.css         # Responsive light/dark theme styling using Cradle tokens
# Cron Expression & Schedule Visualizer — Architecture

## Goal

Provide an offline, zero-dependency developer utility for parsing, validating, explaining, and simulating 5-field cron expressions and standard macro presets (`@hourly`, `@daily`, `@weekly`, `@monthly`, `@yearly`).

## Folder Structure

```text
projects/dev-tools/cron-expression-visualizer/
├── ARCHITECTURE.md   # Component design and scheduling semantics
├── cronParser.js     # Pure ES6 cron parser, humanizer, and next-run scheduler
├── index.html        # Accessible semantic UI with theme toggle and Back to Home link
├── script.js         # UI state binding, preset chips, and localStorage persistence
└── style.css         # Responsive light/dark theme styling using Cradle tokens
# Cron Expression Builder & Next-Run Inspector — Architecture

## Goal

Provide an offline, zero-dependency 5-field cron expression builder, validator, plain-English translator, and local-timezone execution-time simulator.

## Folder Structure

```text
projects/dev-tools/cron-builder/
├── ARCHITECTURE.md   # Cron grammar, DOM/DOW OR semantics, and scheduler design
├── cronParser.js     # Pure 5-field lexer, alias expander, English formatter, and next-run iterator
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and field inputs
├── script.js         # Synchronized expression/field builder, preset loader, and date formatter
└── style.css         # Responsive light/dark theme styling using Cradle tokens
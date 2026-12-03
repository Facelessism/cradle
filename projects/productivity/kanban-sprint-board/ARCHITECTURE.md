# Kanban Sprint Board — Architecture

## Goal

Provide a keyboard-accessible sprint task board supporting customizable workflow columns, Work-In-Progress (WIP) limit enforcement, priority tags, JSON schema-validated backup/restore, and isolated `localStorage` persistence under `cradle:kanban-sprint-board:*`.

## Folder Structure

```text
projects/productivity/kanban-sprint-board/
├── ARCHITECTURE.md   # Storage namespace, accessibility model, and schema specification
├── boardStore.js     # Pure immutable board state transitions, WIP checks, and JSON validator
├── index.html        # Accessible HTML UI with live ARIA status region and Back to Home link
├── script.js         # Pointer drag-and-drop, keyboard arrow-key navigation, and DOM renderer
└── style.css         # Responsive light/dark theme styling using Cradle tokens
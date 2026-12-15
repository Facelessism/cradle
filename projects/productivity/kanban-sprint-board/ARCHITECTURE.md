# Project Architecture — Kanban Sprint Board

---

## Overview

Kanban Sprint Board is a keyboard-accessible sprint task management mini supporting customizable workflow columns, Work-In-Progress (WIP) limit enforcement, priority tags, JSON schema-validated backup/restore, and isolated `localStorage` persistence under `cradle:kanban-sprint-board:*`.

---

## Purpose & Goals

- Provide a tactile drag-and-drop AND full keyboard (`ArrowLeft`/`Right`/`Up`/`Down`) sprint workflow board
- Enforce column WIP limits transparently without losing user state
- Validate imported/exported JSON board backups cleanly against an explicit schema
- Isolate persisted tasks safely via Cradle storage conventions

---

## Folder Structure

```text
projects/productivity/kanban-sprint-board/
├── ARCHITECTURE.md   # Storage namespace, accessibility model, and schema specification
├── assets/
│   └── favicon.svg   # Project icon asset
├── boardStore.js     # Pure immutable board state transitions, WIP checks, and JSON validator
├── index.html        # Accessible HTML UI with live ARIA status region and Back to Home link
├── script.js         # Pointer drag-and-drop, keyboard arrow-key navigation, and DOM renderer
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

---

## System / Project Architecture Overview

`boardStore.js` acts as a pure immutable reducer managing columns, cards, WIP limit checks, reordering, and JSON schema validation. `script.js` renders columns/cards into `index.html`, translates pointer drag-and-drop and keyboard arrow-key gestures into store transitions, announces state changes to an ARIA live region, and persists snapshots in `localStorage`.

---

## Component Breakdown

| File            | Responsibility                                                                 |
| --------------- | ------------------------------------------------------------------------------ |
| `index.html`    | Board header, task composer form, columns mount, ARIA status region, shared UI |
| `style.css`     | Horizontal responsive column layout, priority badges, drag highlights, themes  |
| `boardStore.js` | Pure immutable state actions, WIP enforcement, and JSON import validation      |
| `script.js`     | DOM rendering, drag/drop & arrow-key handlers, JSON export/import wiring       |

---

## Data Flow / Execution Flow

```text
User creates, drags, keyboard-moves, or imports sprint cards
        ↓
script.js dispatches immutable transition to boardStore.js
        ↓
boardStore validates WIP limits / schema and returns updated board state + status message
        ↓
script.js saves serialized JSON to localStorage (cradle:kanban-sprint-board:*)
        ↓
DOM re-renders columns and updates ARIA live region announcement
```

---

## Key Features

- Full keyboard card movement (`ArrowLeft` / `ArrowRight` across columns, `ArrowUp` / `ArrowDown` within columns) plus HTML5 drag-and-drop
- Per-column WIP limit enforcement and visual capacity indicators
- Schema-validated JSON export/import and demo reset
- Cradle dark/light theme toggle and `BackToHome` navigation

---

## Technologies Used

| Technology         | Purpose                                                    |
| ------------------ | ---------------------------------------------------------- |
| HTML5              | Accessible forms, ARIA live announcements, drag attributes |
| CSS3               | Flexbox/Grid columns, priority pill colors, theme tokens   |
| Vanilla JavaScript | Immutable state reducer, JSON validation, `localStorage`   |

---

## File Responsibilities

- **`index.html`**: Defines action bar, task creation form, column container, and shared UI links.
- **`boardStore.js`**: Validates board JSON structures, computes WIP capacity checks, and performs immutable card moves.
- **`script.js`**: Binds form/drag/keyboard/import events, renders cards, and manages `localStorage`.
- **`style.css`**: Styles responsive sprint lanes, priority badges, and focus indicators.

---

## Design Decisions

- **Pure Immutable State Store (`boardStore.js`)**: Decoupling state mutations from DOM rendering keeps WIP enforcement and schema validation deterministic and unit-testable.
- **Keyboard Parity**: Every pointer drag action has an accessible arrow-key equivalent announced via ARIA live regions.

---

## Dependencies

None (uses native Web Storage, Drag and Drop API, and Cradle shared UI components).

---

## Future Improvements

- Add inline column WIP configuration modal and swimlane filtering
- Support due dates and story-point totals per column

---

## Known Limitations

- Single-user local persistence only; multi-user real-time collaboration is out of scope for static hosting.

---

## Development Notes

- Serve locally (`npm run dev`) so Cradle's shared CSS, theme toggle, and `BackToHome` components load cleanly.

---

## License & Attribution

- **Project License:** MIT
- **Third-Party Assets:** None.

---

## References

- [WAI-ARIA Authoring Practices — Live Regions](https://www.w3.org/WAI/ARIA/apg/)
- [MDN Web Docs — HTML Drag and Drop API](https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API)

# Spaced-Repetition (SM-2) Flashcard Deck Studio — Architecture

## Goal

Provide an offline active-recall flashcard trainer powered by the SuperMemo-2 (SM-2) spaced-repetition scheduling algorithm, deterministic due-queue ordering, JSON deck import/export, and scoped `localStorage` persistence under `cradle:spaced-repetition-cards:state`.

## Folder Structure

```text
projects/productivity/spaced-repetition-cards/
├── ARCHITECTURE.md   # SM-2 ease factor mathematics, interval progression, and storage schema
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and review stage
├── script.js         # Active-recall review loop, keyboard shortcuts, and JSON deck I/O
├── sm2Scheduler.js   # Pure SM-2 ease/interval engine, due-queue sorter, and scoped store
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

# Pomodoro & Deep-Work Session Analytics Tracker — Architecture

## Goal

Provide an offline focus and break timer that eliminates background-tab timer drift by anchoring countdown state to `Date.now()` target timestamps, aggregating daily streaks and category tag metrics, and persisting logs exclusively under `cradle:deep-work-tracker:state`.

## Folder Structure

```text
projects/productivity/deep-work-tracker/
├── ARCHITECTURE.md   # Drift-resistant timestamp architecture and storage namespace
├── focusStore.js     # Pure Date.now() delta timer math, streak aggregator, and scoped store
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and session log
├── script.js         # UI controller, visibilitychange resync, and CSV/JSON export bindings
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

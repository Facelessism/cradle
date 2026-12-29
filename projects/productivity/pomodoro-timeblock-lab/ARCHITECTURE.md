# Pomodoro & Time-Block Session Planner — Architecture

## Goal

Provide an offline focus timer and time-block planner driven by a pure drift-corrected timer state machine, automatic cycle-phase transitions (`focus` / `shortBreak` / `longBreak`), synthesized Web Audio chimes, and scoped `localStorage` session logging.

## Folder Structure

```text
projects/productivity/pomodoro-timeblock-lab/
├── ARCHITECTURE.md   # Drift-corrected timer math, phase transitions, and storage cleanup
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and timer controls
├── script.js         # UI controller, interval ticker, Web Audio chime trigger, and queue view
├── style.css         # Responsive light/dark theme styling using Cradle tokens
└── timerStore.js     # Pure timer state machine, phase reducer, stats, and scoped storage
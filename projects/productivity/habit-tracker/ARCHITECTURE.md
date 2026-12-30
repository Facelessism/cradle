# Daily Habit Tracker & Streak Lab — Architecture

## Goal

Provide an offline daily habit tracker with a 7-day check-in matrix, pure streak calculation (current and longest streaks), weekly completion rates, and scoped `localStorage` persistence under `cradle:habit-tracker:state`.

## Folder Structure

```text
projects/productivity/habit-tracker/
├── ARCHITECTURE.md   # Streak math, state transitions, and storage policy
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and grid
├── script.js         # 7-day matrix renderer, KPI updates, and event wiring
├── streakLogic.js    # Pure date-key utilities, streak calculators, and scoped store
└── style.css         # Responsive light/dark theme styling using Cradle tokens
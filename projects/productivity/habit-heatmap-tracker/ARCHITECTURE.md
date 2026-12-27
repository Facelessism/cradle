# Habit Streak & Year Heatmap Tracker — Architecture

## Goal

Provide an offline daily-consistency tracker featuring customizable habits, one-click daily check-ins, a rolling 52-week contribution heatmap, current/longest streak statistics, 30-day completion rates, and JSON backup stored under `cradle:habit-heatmap-tracker:state`.

## Folder Structure

```text
projects/productivity/habit-heatmap-tracker/
├── ARCHITECTURE.md   # Local date-key design, rolling 52-week matrix, and storage schema
├── habitStore.js     # Pure local-date utilities, calendar matrix builder, stats, and store
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and heatmap
├── script.js         # Heatmap renderer, check-in toggles, habit CRUD, and JSON import/export
└── style.css         # Responsive light/dark theme styling using Cradle tokens
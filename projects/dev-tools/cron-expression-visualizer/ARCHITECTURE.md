# Project Architecture — Cron Expression & Schedule Visualizer

---

## Overview

Cron Expression & Schedule Visualizer is an offline, zero-dependency developer utility for parsing, validating, explaining, and simulating 5-field cron expressions alongside standard macro presets (`@hourly`, `@daily`, `@weekly`, `@monthly`, `@yearly`). It translates raw cron syntax into human-readable schedules and previews upcoming execution timestamps entirely in the browser.

---

## Purpose & Goals

- Provide a self-contained cron parser and validator without external scheduling libraries
- Translate complex 5-field cron expressions (ranges, steps, lists, named days/months) into clear English descriptions
- Simulate upcoming execution timestamps deterministically from the current local time
- Persist theme preferences and recent expressions cleanly inside Cradle's namespaced browser storage

---

## Folder Structure

```text
projects/dev-tools/cron-expression-visualizer/
├── ARCHITECTURE.md   # Component design and scheduling semantics
├── assets/
│   └── favicon.svg   # Project icon asset
├── cronParser.js     # Pure ES6 cron parser, humanizer, and next-run scheduler
├── index.html        # Accessible semantic UI with theme toggle and Back to Home link
├── script.js         # UI state binding, preset chips, and localStorage persistence
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

---

## System / Project Architecture Overview

The application separates pure parsing logic from DOM presentation. `cronParser.js` owns field tokenization, macro normalization, humanization, and next-occurrence calculation, while `script.js` binds user input and preset chips in `index.html` to live field breakdowns and upcoming run previews.

---

## Component Breakdown

| File            | Responsibility                                                            |
| --------------- | ------------------------------------------------------------------------- |
| `index.html`    | Semantic inputs, preset chips, breakdown cards, and shared UI mount       |
| `style.css`     | Responsive layout and light/dark theme variables aligned with Cradle      |
| `cronParser.js` | Pure 5-field cron parser, validator, humanizer, and execution simulator   |
| `script.js`     | Input event listeners, live error/status updates, and preset interactions |

---

## Data Flow / Execution Flow

```text
User edits cron input or selects a preset chip
        ↓
script.js passes expression to cronParser.js
        ↓
cronParser validates 5 fields and builds human-readable summary + field breakdown
        ↓
Scheduler computes next N matching timestamps
        ↓
script.js updates breakdown panels, schedule list, and ARIA status region
```

---

## Key Features

- Live validation and field-by-field breakdown (`minute`, `hour`, `day of month`, `month`, `day of week`)
- Standard macro preset chips (`@hourly`, `@daily`, `@weekly`, `@monthly`, `@yearly`)
- Next upcoming execution timestamp calculator and timezone display
- Accessible controls with Cradle theme toggle and `BackToHome` navigation

---

## Technologies Used

| Technology         | Purpose                                                       |
| ------------------ | ------------------------------------------------------------- |
| HTML5              | Semantic form controls, ARIA status regions, and page shell   |
| CSS3               | Responsive flexbox/grid layout and CSS custom property themes |
| Vanilla JavaScript | Cron parsing engine, date iteration, and DOM event handling   |

---

## File Responsibilities

- **`index.html`**: Defines expression input, preset buttons, breakdown output containers, and shared component tags.
- **`cronParser.js`**: Implements macro expansion, field range/step parsing, human description generation, and next-run iteration.
- **`script.js`**: Synchronizes DOM inputs with parser output, saves state, and handles keyboard-accessible preset chips.
- **`style.css`**: Provides visual styling for breakdown cards, status badges, and responsive viewports.

---

## Design Decisions

- **Engine / UI Separation**: Keeping `cronParser.js` free of DOM dependencies enables deterministic unit testing in Node.js and straightforward browser execution.
- **Zero Dependencies**: Eliminates bundle tooling and third-party cron packages while adhering to Cradle's self-contained mini contract.

---

## Dependencies

None (uses native browser APIs and Cradle shared UI components).

---

## Future Improvements

- Support 6-field seconds-precision and Quartz-style `L` / `W` / `#` extensions
- Export upcoming schedule runs as `.ics` calendar events

---

## Known Limitations

- Standard 5-field POSIX cron syntax only; non-standard seconds or `@reboot` triggers are rejected as unsupported.
- Day-of-month and day-of-week matching follows standard cron OR semantics when both are restricted.

---

## Development Notes

- Serve from the repository root (`npm run dev` or `npx live-server`) so shared Cradle UI components load cleanly via relative paths.

---

## License & Attribution

- **Project License:** MIT
- **Third-Party Assets:** None.

---

## References

- [POSIX crontab Specification](https://pubs.opengroup.org/onlinepubs/9699919799/utilities/crontab.html)
- [MDN Web Docs — Date](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date)

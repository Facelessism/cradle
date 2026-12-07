# Project Architecture — Sorting Algorithm Visualizer

---

## Overview

Sorting Algorithm Visualizer provides a deterministic, step-by-step interactive sorting visualizer covering Bubble, Selection, Insertion, Merge, Quick, and Heap Sort with full pause/play transport controls, speed adjustment, timeline scrubbing, and single-step forward/backward inspection.

---

## Purpose & Goals

- Model sorting algorithms as pure ES6 generators yielding immutable frame snapshots
- Allow effortless forward/backward timeline scrubbing without re-running algorithms
- Provide synchronized comparison/swap telemetry and optional Web Audio pitch feedback
- Respect reduced-motion preferences and maintain keyboard-accessible transport controls

---

## Folder Structure

```text
projects/math/sorting-algorithm-visualizer/
├── ARCHITECTURE.md   # Generator frame model and playback architecture
├── algorithms.js     # Pure ES6 generator functions yielding immutable frame snapshots
├── assets/
│   └── favicon.svg   # Project icon asset
├── index.html        # Accessible UI with transport controls, scrubber, and Back to Home link
├── script.js         # Timeline controller, DOM bar renderer, and Web Audio synthesizer
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

---

## System / Project Architecture Overview

`algorithms.js` encapsulates six sorting algorithms (`bubble`, `selection`, `insertion`, `merge`, `quick`, `heap`) as pure generators emitting immutable state frames (`array`, `comparing`, `swapping`, `sorted`, counters). `script.js` materializes frame timelines on demand so users can play, pause, adjust speed, scrub directly with `<input type="range">`, or step forward/backward frame-by-frame in `index.html`.

---

## Component Breakdown

| File            | Responsibility                                                             |
| --------------- | -------------------------------------------------------------------------- |
| `index.html`    | Algorithm selector, array size/speed sliders, scrubber, bars stage, UI     |
| `style.css`     | Color-coded bar states (default, comparing, swapping, sorted) and themes   |
| `algorithms.js` | Pure generator implementations emitting deterministic sorting frame arrays |
| `script.js`     | Playback timer loop, scrubber binding, DOM bar renderer, and Web Audio cue |

---

## Data Flow / Execution Flow

```text
User selects algorithm & array size (or generates new array)
        ↓
script.js records deterministic frame sequence from algorithms.js generator
        ↓
Playback loop or manual scrubber updates active frameIndex
        ↓
script.js applies height + state classes to visual bars and updates counters
        ↓
Optional Web Audio synthesizer plays frequency mapped to active element value
```

---

## Key Features

- Six algorithms: Bubble, Selection, Insertion, Merge, Quick, and Heap Sort
- Bi-directional timeline scrubbing plus Step Back / Step Forward / Play-Pause controls
- Live comparison and write/swap counters with optional Web Audio pitch cues
- Cradle dark/light theme toggle and `BackToHome` navigation

---

## Technologies Used

| Technology         | Purpose                                                    |
| ------------------ | ---------------------------------------------------------- |
| HTML5              | Range sliders, ARIA transport buttons, live telemetry      |
| CSS3               | Flexbox bar chart visualization and semantic color tokens  |
| Vanilla JavaScript | ES6 generator snapshots, Web Audio API tones, DOM renderer |

---

## File Responsibilities

- **`index.html`**: Renders algorithm dropdowns, transport toolbar, range scrubber, and shared scripts.
- **`algorithms.js`**: Defines sorting generators and records frame snapshots safely in pure JS.
- **`script.js`**: Controls playback intervals, bar rendering, audio toggle, and slider scrubbing.
- **`style.css`**: Styles sorting bar transitions, responsive panels, and theme variants.

---

## Design Decisions

- **Recorded Immutable Frame Timeline**: Collecting finite frames up front makes backward stepping and timeline scrubbing `O(1)` without invertible mutations.

---

## Dependencies

None (uses native ES6 generators, Web Audio API, and Cradle shared UI components).

---

## Future Improvements

- Side-by-side comparison race mode between two algorithms
- Custom array CSV/space-separated input mode

---

## Known Limitations

- Pre-recording every frame caps maximum array size (~80–120 elements) to keep `O(n^2)` frame histories responsive in browser memory.

---

## Development Notes

- Serve locally (`npm run dev`) so Cradle's shared stylesheet and `BackToHome` modules load consistently.

---

## License & Attribution

- **Project License:** MIT
- **Third-Party Assets:** None.

---

## References

- [MDN Web Docs — Iterators and Generators](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Iterators_and_Generators)
- [MDN Web Docs — Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)

# Modular Clock Explorer

## Overview

Modular Clock Explorer shows repeated addition on a clock with a selectable number of positions. Change the start or step, then move through the cycle and see which positions are reachable.

## Purpose & Goals

- Make modular arithmetic easier to see.
- Show how the step and clock size affect a cycle.
- Keep the mini simple to run and explore.

## Folder Structure

```text
modular-clock-explorer/
├── ARCHITECTURE.md   # Project design and usage
├── app.mjs           # Clock rendering and interaction
├── index.html        # Accessible page and controls
├── math.mjs          # Modular arithmetic and cycle calculation
├── math.test.mjs     # Tests for the math helpers
├── project.json      # Gallery description and tags
├── script.js         # Entry point loaded by the page
├── style.css         # Responsive styling
└── thumbnail.svg     # Project gallery image
```

## System / Project Architecture Overview

The page loads a small JavaScript entry module. The math helpers calculate a complete cycle, and the app draws the current and visited positions with SVG. Cradle's shared theme and BackToHome components provide the site-wide controls.

## Component Breakdown

| File | Responsibility |
|---|---|
| index.html | Page structure, labels, and controls |
| script.js | Starts the mini by loading the app module |
| app.mjs | Validates inputs, tracks steps, and renders the clock |
| math.mjs | Normalizes values and calculates the modular orbit |
| math.test.mjs | Checks arithmetic and cycle behavior |
| style.css | Responsive layout, focus states, and theme colors |
| project.json | Gallery description and search tags |

## Data Flow / Execution Flow

1. The browser loads index.html and its shared Cradle components.
2. Input changes reset the step counter.
3. The app asks math.mjs for the cycle from the chosen start and step.
4. SVG marks each clock position and highlights the current one.
5. Text reports the current position, cycle length, and full sequence.

## Key Features

- Clock sizes from 2 to 24.
- Positive and negative whole-number steps.
- Step-by-step movement and reset.
- Cycle length and sequence shown in text.
- Native controls that work with a keyboard.

## Technologies Used

| Technology | Purpose |
|---|---|
| HTML | Accessible controls and page structure |
| CSS | Responsive layout and theme styling |
| JavaScript modules | Input handling and arithmetic |
| SVG | Scalable clock drawing |

## File Responsibilities

math.mjs exports mod and orbit. app.mjs reads the controls, updates the step index, and draws SVG elements. script.js loads app.mjs, while index.html provides the controls and shared Cradle components.

## Design Decisions

SVG keeps the clock clear at different sizes. The sequence and status are also displayed as text so the result does not rely on color alone. Arithmetic is kept separate from rendering so it can be tested directly.

## Dependencies

There are no external dependencies or third-party assets. The mini uses shared Cradle theme and navigation components.

## Future Improvements

- Add an optional animation between clock positions.
- Explain the relationship between cycle length and greatest common divisor.

## Known Limitations

Clock size is limited to 2–24 and step size to −24–24 to keep the display readable. The current step is not saved between visits.

## Development Notes

Serve the repository through a local HTTP server because the mini uses JavaScript modules. Run the math tests with Node's built-in test runner.

## License & Attribution

This project is covered by the repository's MIT License. It includes no third-party assets.

## References

- Cradle Mini-Project Module Contract in docs/MINI_CONTRACT.md
- Modular arithmetic and repeated addition

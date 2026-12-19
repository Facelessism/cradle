# Project Architecture

## Overview

Urban Micro-Climate & AQI Simulator is an interactive, zero-dependency 2D urban sustainability sandbox built with HTML5 Canvas, CSS Custom Properties (`tokens.css`), and vanilla ES6+ JavaScript. Users can paint land-use tiles onto a 12×12 city grid and immediately inspect estimated changes to surface temperature delta (°C), Air Quality Index (AQI), and annual carbon offset (kg CO₂/yr). All calculations run offline in the browser using an educational neighbor-diffusion model.

## Purpose & Goals

- Provide a hands-on, spatial sandbox for exploring urban heat island mitigation and air-quality trade-offs.
- Separate pure simulation math (`engine.js`) from DOM/Canvas rendering (`script.js`) so calculations can be unit tested headlessly with Node.js.
- Follow Cradle's Tier 1 (static, zero-build) mini-project contract with shared navigation, theme tokens, escaping, and validated local persistence.

## Folder Structure

```text
urban-microclimate-sim/
├── index.html          # Semantic UI shell and shared Cradle component links
├── style.css           # Responsive light/dark layout built on tokens.css
├── engine.js           # Pure UMD simulation engine (grid, diffusion, AQI, carbon, schema validation)
├── script.js           # Canvas renderer, heatmap overlays, drag painting, HUD, CradleStorage integration
└── ARCHITECTURE.md     # Architecture documentation
```

## System / Project Architecture Overview

The project uses a strict separation between simulation logic and UI rendering:

- `engine.js` exports a UMD module (`UrbanMicroclimateEngine` in the browser, `module.exports` in Node.js) containing tile definitions, preset builders, 4-neighbor diffusion math, budget checks, and save-state schema validation.
- `script.js` handles user input, HTML5 Canvas drawing (tiles, thermal heatmap, AQI heatmap), hover inspection, theme-aware rendering, and `CradleStorage` persistence.
- `index.html` loads Cradle's shared `tokens.css`, `BackToHome.js`, `ThemeToggle.js`, `storage.js`, and `escapeHtml.js` via relative paths.

## Component Breakdown

| File              | Responsibility                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------ |
| `index.html`      | Page structure, accessibility labels, metrics HUD, controls, and canvas container          |
| `style.css`       | Light/dark theming via `tokens.css`, responsive two-column grid layout, button/card styles |
| `engine.js`       | Pure simulation model, scenario presets, budget constraint helper, and schema validator    |
| `script.js`       | Canvas 2D rendering, pointer drag-painting, overlay toggles, HUD updates, storage calls    |
| `ARCHITECTURE.md` | Project overview, data flow, design decisions, and licensing                               |

## Data Flow / Execution Flow

```text
User opens index.html
↓
Browser loads tokens.css, style.css, shared Cradle utilities, engine.js, script.js
↓
Initialization builds the default "Balanced Eco-District" 12×12 grid
↓
User paints a tile, switches overlay, selects a preset, or loads a saved layout
↓
engine.js computes diffused tempField, aqiField, estimated AQI, carbon offset, and total cost
↓
script.js redraws the HTML5 Canvas and updates the live HUD metrics
```

## Key Features

- **Interactive 12×12 City Grid Sandbox:** Click or drag to place Open Lot, Tree Canopy, Green Corridor, Solar Roof, Water Body, Residential Block, and Traffic Lane tiles.
- **Real-Time Micro-Climate & Diffusion Engine:** Applies a 4-neighbor orthogonal diffusion rule (60% self weight, 40% neighbor average) to estimate local and grid-wide temperature (°C), AQI, and annual carbon offset (kg CO₂/yr).
- **Thermal & AQI Heatmap Overlays:** Switch between standard Tiles view, Thermal delta overlay, and AQI delta overlay directly on the Canvas.
- **Scenario Presets & Budget Mode:** One-click presets (`Concrete Heat Island`, `Balanced Eco-District`, `Solar-First Grid`), grid reset, and an optional budget constraint.
- **Validated Local Persistence:** Saves, loads, and clears layouts via `CradleStorage` with schema version and tile-ID validation.

## Technologies Used

| Technology                                                                                        | Purpose                                                          |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| HTML5                                                                                             | Semantic markup and Canvas 2D surface                            |
| CSS3 (Grid, Flexbox, Custom Properties)                                                           | Responsive layout and Light/Dark themes                          |
| Vanilla JavaScript (ES6+)                                                                         | Simulation engine, Canvas rendering, and event handling          |
| Cradle Shared UI (`tokens.css`, `BackToHome.js`, `ThemeToggle.js`, `storage.js`, `escapeHtml.js`) | Navigation, theming, storage abstraction, and XSS-safe rendering |

## File Responsibilities

### `engine.js`

- `createGrid(size, fillTile)` — initializes a square grid filled with a valid tile ID
- `buildPreset(name, size)` — generates `heat-island`, `eco-district`, or `solar-first` layouts
- `computeMetrics(grid)` — calculates diffused `tempField`, `aqiField`, `estimatedTempC`, `estimatedAqi`, `aqiCategory`, `totalCarbonKg`, and `totalCost`
- `canAffordChange(...)` — enforces optional budget constraints before painting a tile
- `validateSavedState(raw, expectedSize)` — validates schema version, dimensions, and tile IDs

### `script.js`

- `renderPalette()` — renders the tile palette safely using `escapeHtml`
- `drawGrid(metrics)` — draws tiles or thermal/AQI heatmaps and hover highlight onto Canvas 2D
- `updateHud(metrics)` — updates live metric cards and budget status text
- `saveLayout()` / `loadLayout()` / `clearSavedLayout()` — manages persistence through `CradleStorage`

## Design Decisions

- **UMD engine separation:** Keeping `engine.js` DOM-free allows the same file to run in the browser and be imported directly by Node's built-in test runner (`node --test`).
- **Educational model transparency:** All temperature, AQI, and carbon outputs are clearly labeled as simplified estimates from an educational model rather than real-world meteorological forecasts.
- **Zero-build Tier 1 runtime:** No bundler, framework, or external CDN dependencies are required, enabling offline use.

## Dependencies

| Dependency              | Version | How loaded                | Purpose                                       |
| ----------------------- | ------- | ------------------------- | --------------------------------------------- |
| Cradle `tokens.css`     | local   | Relative `<link>`         | Shared design tokens and theme variables      |
| Cradle `BackToHome.js`  | local   | Relative `<script defer>` | Required back-to-home navigation              |
| Cradle `ThemeToggle.js` | local   | Relative `<script defer>` | Light/Dark theme switcher                     |
| Cradle `storage.js`     | local   | Relative `<script>`       | `CradleStorage` persistence wrapper           |
| Cradle `escapeHtml.js`  | local   | Relative `<script>`       | Safe HTML escaping for dynamic palette markup |

## Future Improvements

- Add wind-direction bias to the diffusion kernel so downwind cooling/pollution plumes can be explored.
- Add export/import of layouts as JSON files.
- Add undo/redo history for grid edits.

## Known Limitations

- Uses a simplified 4-neighbor orthogonal diffusion model rather than full fluid dynamics.
- Outputs are relative educational estimates and do not account for elevation, humidity, or diurnal cycles.

## Development Notes

- Serve from the repository root using `npm run dev` or `python -m http.server 8000`, then visit `/projects/misc/urban-microclimate-sim/`.
- Run unit tests from the repository root with `node --test tests/urban-microclimate-sim.test.js`.

## License & Attribution

- **Project License:** MIT
- **Third-Party Assets:** None. Built with native browser APIs and Cradle's built-in shared UI utilities.

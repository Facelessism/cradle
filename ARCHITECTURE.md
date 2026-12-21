# Architecture.md - Cradle

## Overview

Cradle is a personal, static, framework-free website that catalogs a growing collection of small experiments: games, AI/ML demos, dev tools, productivity utilities, and misc projects. The repository is not one application but two layers: a root landing page that lists and links to every project, and a `projects/` directory of independent, self-contained mini-projects. A small Node.js script scans the project folders and generates the metadata the landing page reads, so the list of projects never has to be hand-maintained.

---

## Purpose & Goals

- Give visitors and contributors a single entry point to browse every experiment in the repo
- Keep each project fully isolated and independently runnable, with no shared framework or build step
- Derive project metadata from the folder structure instead of a hand-written registry
- Offer a small, dependency-free UI component library that the landing page and, optionally, individual projects can reuse
- Stay runnable as static files, with no bundler or server required

---

## Folder Structure

```text
cradle/
├── index.html                    # Landing page shell: hero, search, category filters, project grid
├── script.js                     # Landing page logic: fetch/cache projects, render grid, filtering
├── style.css                     # Landing page styles
├── package.json                  # npm scripts (generate, dev, build) and repo metadata
├── package-lock.json
│
├── data/
│   └── projects.json             # Generated project registry, consumed by script.js
│
├── scripts/
│   ├── generate-projects.js      # Scans projects/ and (re)writes data/projects.json
│   ├── generate-readme-table.js  # Generates and validates the README.md projects table against data/projects.json
│   ├── validate-projects-sync.js # Validates data/projects.json synchronization against projects/ and generator output
│   ├── theme.js                  # Light/dark theme init + toggle, persisted to localStorage
│   └── worker.js                 # Web Worker offloading search/category filtering from the main thread
│
├── src/
│   └── components/
│       └── ui/                   # Cradle UI - shared, framework-free component library
│           ├── tokens.css        # Design tokens (colors, spacing) shared by all components
│           ├── escapeHtml.js     # Shared HTML escaping utility (window.CradleEscape)
│           ├── index.js          # Barrel loader exposing window.CradleUI, lazy-loads components
│           ├── demo.html         # Standalone demo/preview page for the component library
│           ├── README.md         # Component library usage docs
│           ├── Button/Button.js
│           ├── Card/Card.js
│           ├── ThemeToggle/ThemeToggle.js
│           ├── Navbar/Navbar.js
│           ├── BackToHome/BackToHome.js
│           └── Keybindings/Keybindings.js
│
├── projects/                     # Every experiment, grouped by category
│   ├── aiml/                     # ai-circuit-builder, image-classifier, neural-network-playground
│   ├── dev-tools/                # cpu-emulator
│   ├── games/                    # 2048-game, cannon-shooting, chess, dot-game, ludo-game,
│   │                              #   memory-flip-game, stone-paper-scissors-game
│   ├── misc/                     # meme-generator
│   └── productivity/             # attendance-tracker
│       └── <project-name>/       # Each project folder is self-contained:
│           ├── index.html        #   own entry point
│           ├── script.js/logic.js
│           ├── style.css
│           └── ARCHITECTURE.md   #   project-specific architecture doc
│
├── tests/                        # Root-level tests over individual projects' pure logic modules
│   ├── 2048-grid.test.js
│   ├── 2048-logic.test.js
│   ├── attendance-tracker.test.js
│   ├── chess-logic.test.js
│   ├── memory-flip.test.js
│   └── stone-paper-scissors.test.js
│
├── docs/
│   ├── ASSET_PIPELINE.md         # How static assets are named, fingerprinted and cached
│   └── MINI_CONTRACT.md          # Contract every mini-project must follow
├── ARCHITECTURE.md               # This file
├── ARCHITECTURE_TEMPLATE.md      # Template every project copies for its own ARCHITECTURE.md
├── STORAGE_POLICY.md             # Storage API and conflict-resolution strategy
├── TESTING.md                    # Unified testing architecture and CI strategy
├── THIRD_PARTY_POLICY.md         # Rules for loading external models and scripts
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
└── README.md
```

---

## System / Project Architecture Overview

Cradle is a directory of independent applications sitting behind a shared discovery layer.

- The **discovery layer** (`index.html`, `script.js`, `style.css`) has no knowledge of any project's internal code. It only reads the metadata in `data/projects.json`: a title, a category, and a relative path.
- Each **project** under `projects/<category>/<name>/` is a standalone static site with its own `index.html`. It does not import from the root app, and the root app does not import from it. The only requirement is that the folder sits under `projects/` so `generate-projects.js` can discover it.
- The **component library** (`src/components/ui/`) is an optional shared dependency, loaded via `<script>` tags. The root app uses it directly; individual projects may opt in but are not required to.
- There is no backend and no build step to run the site: it is served as static files.

```mermaid
graph TD
    A[projects/ folder tree] -->|npm run generate| B[scripts/generate-projects.js]
    B --> C[data/projects.json]
    C -->|fetch| D[script.js]
    D --> E[IndexedDB cache: CradleDB]
    D --> F[renderCategories / renderProjects]
    F --> G[Cradle UI: Card, Button]
    D -->|search + category state| H[scripts/worker.js]
    H -->|filtered list| F
    F --> I[index.html projects-grid]
    I -->|Open Project link| J[projects/category/name/index.html]
```

---

## Component Breakdown

| File / Path                              | Responsibility                                                                                                                                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`                             | Landing page markup: hero, search box, category buttons, project grid, footer                                                                                                                                                 |
| `script.js`                              | Landing page controller: loads/caches project data, renders categories and cards, wires search and filter events                                                                                                              |
| `style.css`                              | Landing page visual styling                                                                                                                                                                                                   |
| `data/projects.json`                     | Generated flat list of `{ title, category, path }` for every project                                                                                                                                                          |
| `scripts/generate-projects.js`           | Build-time script that walks `projects/` and regenerates `data/projects.json`                                                                                                                                                 |
| `scripts/generate-readme-table.js`       | Renders and synchronizes the available projects table in `README.md` from `data/projects.json`                                                                                                                                |
| `scripts/theme.js`                       | Light/dark theme state, `localStorage` persistence, toggle button wiring                                                                                                                                                      |
| `scripts/worker.js`                      | Web Worker that filters the project list by category and search query off the main thread                                                                                                                                     |
| `src/components/ui/*`                    | Shared UI primitives (Button, Card, ThemeToggle, Navbar, BackToHome, Keybindings), the shared HTML escaping utility (`escapeHtml.js`), and design tokens                                                                      |
| `projects/<category>/<name>/`            | One self-contained experiment with its own HTML/CSS/JS and ARCHITECTURE.md                                                                                                                                                    |
| `tests/*.test.js`                        | Node's built-in test runner exercising pure logic exported by individual projects                                                                                                                                             |
| `sw.js`                                  | Service Worker providing PWA offline capabilities, precaching the landing shell, runtime caching opened minis, and managing updates                                                                                           |
| `manifest.webmanifest`                   | Web App Manifest defining application metadata, standalone display mode, theme colors, and icons for PWA installability                                                                                                       |
| `src/utils/serviceWorkerRegistration.js` | Service worker registration controller managing update detection and displaying accessible user update prompts                                                                                                                |
| `src/utils/cradleDb.js`                  | IndexedDB project cache layer with cross-tab reactive state synchronization via `BroadcastChannel` (`CradleSyncChannel`, `subscribeToSync`, `broadcastSync`, `invalidateCache`, `setCachedProjects`, `updateProjectMetadata`) |

---

## Data Flow / Execution Flow

```text
Contributor adds projects/<category>/<project-name>/ with an index.html
        ↓
`npm run generate` runs scripts/generate-projects.js
        ↓
Reads every subdirectory of projects/<category>/, title-cases the folder
name (with acronym fixes, e.g. "ai" → "AI", "cpu" → "CPU")
        ↓
Sorts entries alphabetically by title and writes them to
data/projects.json (generated file, not hand-edited)
        ↓
Browser opens index.html → loads script.js (ES module)
        ↓
script.js requests a validated registry from cradleDb.loadProjects()
        ↓
   Cache hit  → render immediately from cached data, then re-fetch
                data/projects.json in the background and re-render
   Cache miss → fetch data/projects.json directly, populate the cache
        ↓
renderCategories() builds category buttons; renderProjects() builds one
CradleCard per project, each linking to its path via an "Open Project"
CradleButton
        ↓
User types in the search box or clicks a category button
        ↓
If Web Workers are supported, the project list + filters are posted to
scripts/worker.js, which filters off the main thread and posts back the
result; otherwise script.js filters synchronously
        ↓
renderProjects() re-renders the grid with the filtered list
```

---

## Key Features

- Zero-build static site: no bundler, framework, or transpilation needed to run or contribute
- Project registry auto-generated from the folder tree (`scripts/generate-projects.js`)
- Client-side search and category filtering, offloaded to a Web Worker when available
- Responsive keyboard shortcuts (`/` search focus, `Esc` clear/close, `T` theme toggle, `?` helper modal)
- IndexedDB caching of the project list for instant repeat loads, with background refresh
- Real-time cross-tab state synchronization via `BroadcastChannel` in CradleDB: updates, invalidations, and metadata mutations in one tab instantly propagate to other tabs without polling or full page reloads
- Light/dark theme with `localStorage` persistence and an inline pre-paint script to avoid a flash of the wrong theme
- Progressive enhancement and API fallbacks for Web Workers, IndexedDB, localStorage, Web Audio API, and Clipboard API (see [README.md](README.md#browser-compatibility--progressive-fallbacks))
- Strict isolation between projects: each lives entirely inside its own folder and can run independently

---

## Technologies Used

| Technology                                | Purpose                                                         |
| ----------------------------------------- | --------------------------------------------------------------- |
| HTML5                                     | Structure for the landing page and every individual project     |
| CSS3 (Custom Properties / design tokens)  | Landing page styling and the shared Cradle UI token system      |
| Vanilla JavaScript (ES6 modules)          | Landing page logic, theme handling, per-project logic           |
| IndexedDB API                             | Client-side caching of the project registry                     |
| BroadcastChannel API                      | Cross-tab reactive state synchronization and cache invalidation |
| Web Workers                               | Off-main-thread search/category filtering                       |
| Node.js                                   | Runs `scripts/generate-projects.js` at build/dev time           |
| Node's built-in test runner (`node:test`) | Root-level tests for individual projects' pure logic modules    |
| Google Fonts (CDN)                        | Landing page typography (Space Grotesk)                         |

---

## File Responsibilities

### `script.js` (root)

- `refreshGallery()` - requests the initial registry and handles cross-tab notifications
- `displayProjects()` - renders validated snapshots and announces the loaded count
- `renderCategories()` - builds category filter buttons from the loaded projects
- `renderProjects()` - builds the project card grid
- `applyFilters()` - dispatches filtering to the Web Worker or falls back to synchronous filtering
- `updateClearButtonVisibility()` / `clearFilters()` - manage and reset the "Clear Filters" control
- `toggleShortcutsModal()` / Global keydown event listener - handles accessibility keyboard navigation (`/`, `Esc`, `T`, `?`)

### `scripts/generate-projects.js`

- `titleCase(str)` - converts a folder name (e.g. `ai-circuit-builder`) into a display title, with acronym correction (`Ai` → `AI`, `Cpu` → `CPU`)
- `generateProjects()` - walks `projects/<category>/*`, builds the sorted registry, writes `data/projects.json`

### `scripts/theme.js`

- `initTheme()` - reads the saved preference or OS-preferred theme on load with high-contrast detection
- `applyTheme(theme)` - applies the theme class, persists it, updates the toggle button
- `toggleTheme()` - cycles through 3-way modes (Dark → Light → System → Dark)
- `applyHighContrast()` - adapts to `prefers-contrast: more` and `forced-colors: active` media queries

### `scripts/worker.js`

- Single `onmessage` handler that filters a project list by category and search query and posts the filtered result back

### `src/utils/cradleDb.js`

The gallery calls `loadProjects()` with an `onCached` callback. A usable cache
renders immediately while the loader refreshes the registry. Without that
callback a cache hit returns directly. The gallery uses `keepOpen: false` so
the loader closes its connection after the transaction settles.

The loader applies the project sanitizer to cached, fetched and synchronized
records. Local ID-only metadata is excluded from gallery results. A mixed
snapshot retains valid entries. An empty or entirely invalid network snapshot
cannot replace a usable cache. If refresh fails, the loader returns the cached
projects and a refresh error. If storage fails, fresh data remains usable.

Update messages carry a snapshot directly. Invalidation, deletion and clear
messages trigger a cache read and a fetch on a miss. Unrelated keys and stores
are ignored. Writes broadcast only after transaction completion, and ordinary
gallery refreshes do not rebroadcast received events.

- `openDB()` / `getCachedProjects()` - open and read the registry cache
- `setCachedProjects()` / `invalidateCache()` / `clearStore()` / `updateProjectMetadata()` - mutates cache state and dispatches broadcast notices
- `CradleSyncChannel` / `subscribeToSync()` / `broadcastSync()` - manages multi-tab real-time synchronization over the native `BroadcastChannel` API with self-echo suppression and fallback handling

### `src/components/ui/index.js`

- `resolveBase()` - locates the component library's own base URL regardless of how deep the current page is nested under `projects/`
- `CradleUI.loadAll()` / `CradleUI.load(name)` - dynamically load individual component scripts on demand, plus shared utilities (e.g. `CradleUI.load("escapeHtml")`)

### `src/components/ui/escapeHtml.js`

- `escapeHtml(value)` - escapes `& < > " '` so user-controlled text is inert when interpolated into `innerHTML`; shared by the affected mini-projects
- Exposed as `window.CradleEscape.escapeHtml` in the browser and `module.exports.escapeHtml` in Node (UMD, mirroring `exportHtml.js`)

---

## Design Decisions

- **Generated metadata instead of a hand-written registry** - `data/projects.json` is produced by `scripts/generate-projects.js` so adding a project never requires editing a separate list; the folder structure is the single source of truth.
- **Centralized 3-tier build model** - minis are static (Tier 1) by default with zero build step required. Minis needing TypeScript/JSX are centrally bundled from root tooling (Tier 2), and Wasm pipelines (Tier 3) commit pre-built binaries. Local per-mini `package.json` and `node_modules` are strictly prohibited to prevent fragmented tooling and duplicate dependencies (see `docs/BUILD_STRATEGY.md`).
- **IndexedDB cache with background refresh** - the landing page renders instantly from cache on repeat visits while still picking up newly generated projects shortly after.
- **Cross-tab cache synchronization via native BroadcastChannel** - when projects or metadata are updated or invalidated in one tab or mini-project, CradleDB dispatches lightweight broadcast notifications over the native `BroadcastChannel` API. Other open tabs reactively synchronize their in-memory state and UI without manual reloads or polling, with built-in self-echo suppression and graceful degradation in unsupported environments.
- **Web Worker for filtering** - keeps search/category filtering off the main thread as the project list grows, with a synchronous fallback when Workers are unavailable.
- **Zero-dependency component library** - `src/components/ui` is plain JS/CSS with no build tooling, so any project, including ones written before the library existed, can opt in without adopting a framework.
- **Global `Alt+H` shortcut & accessible breadcrumb navigation** - `CradleBackToHome` provides standardized navigation back to the root hub from any mini-project with an optional `Alt+H` keyboard shortcut (safely guarded against editable input fields and exposed via `aria-keyshortcuts="Alt+H"`). It also renders an accessible WAI-ARIA 1.2 breadcrumb hierarchy (`Home > [Category] > [Project Title]`) that retains active category filters (`?category=...`) across multi-level navigation.
- **Per-project ARCHITECTURE.md instead of one giant doc** - each project keeps its own architecture notes; this file documents only the shared root infrastructure and metadata flow.
- **Engine Modules vs. Inline Logic Rationale** - mini-projects featuring dedicated engine/logic/storage modules (`*Engine.js`, `*Logic.js`, `*Storage.js`) encapsulate pure mathematical, algorithmic, and state computations in UMD modules for headless Node.js unit testing. Meanwhile, inline client scripts (`script.js`) handle DOM bindings, rendering loops, and browser UI fallbacks, ensuring zero-build static browser execution alongside automated test coverage.

---

## Dependencies

None at runtime. The site uses only native browser APIs (DOM, `fetch`, IndexedDB, Web Workers) and Node.js's built-in `fs`/`path`/`node:test` modules for tooling and tests.

| Dependency           | Version | How loaded                    | Purpose                                      |
| -------------------- | ------- | ----------------------------- | -------------------------------------------- |
| Space Grotesk (font) | —       | Google Fonts CDN              | Landing page typography                      |
| live-server          | ^1.2.2  | npm, dev-only (`npm run dev`) | Local static file serving during development |

## Future Improvements

- ~~Add a CI check that fails if `data/projects.json` is out of date with the `projects/` folder tree~~ **Fixed** — enforced via `npm run validate:projects-sync` in CI (`healthcheck.yml` and `test.yml`)
- Add automated verification that every project folder contains `ARCHITECTURE.md`
- Derive category display labels from a shared enum instead of formatting folder names directly

---

## Known Limitations

- Category display names are derived mechanically from folder names (e.g. `dev-tools` → "DEV TOOLS"), which can look inconsistent for multi-word categories
- ~~`resolveBase()` in `src/components/ui/index.js` relied on path heuristics (looking for a `projects/` segment) to locate itself; unusual hosting setups could break it~~ **Fixed** — now uses `<meta name="cradle-ui-base">` tag (Strategy 1), script-src scanning (Strategy 2), `document.currentScript` (Strategy 3), with a clean fallback to the repo root

---

## Development Notes

- Regenerate the project registry after adding, renaming, or removing a project folder:

  ```bash
  npm run generate
  ```

- Serve the site locally instead of using `file://`, since `fetch("./data/projects.json")` and Web Workers require an HTTP context in most browsers:

  ```bash
  python3 -m http.server 8000
  ```

- Run the root-level test suite:

  ```bash
  npm test
  ```

- When adding a new project, follow `CONTRIBUTING.md` and copy `ARCHITECTURE_TEMPLATE.md` into the new project's own folder as its `ARCHITECTURE.md`.

---

## References

- [`README.md`](README.md) - project overview and getting-started instructions
- [`docs/ASSET_PIPELINE.md`](docs/ASSET_PIPELINE.md) - asset types, thumbnail fingerprinting (`thumbnailHash`), and cache policy
- [`docs/MINI_CONTRACT.md`](docs/MINI_CONTRACT.md) - required files, entrypoint, lifecycle, and browser API rules for every mini
- [`docs/BUILD_STRATEGY.md`](docs/BUILD_STRATEGY.md) - centralized build and bundling strategy, 3-tier build model, and anti-duplication policy
- [`CONTRIBUTING.md`](CONTRIBUTING.md) - contribution workflow, including the architecture-documentation requirement for new projects
- [`ARCHITECTURE_TEMPLATE.md`](ARCHITECTURE_TEMPLATE.md) - standardized template used for every per-project `ARCHITECTURE.md`
- [`src/components/ui/README.md`](src/components/ui/README.md) - usage docs for the shared Cradle UI component library
- [`STORAGE_POLICY.md`](STORAGE_POLICY.md) - storage API and conflict-resolution strategy
- [`TESTING.md`](TESTING.md) - unified testing architecture and CI strategy
- [`THIRD_PARTY_POLICY.md`](THIRD_PARTY_POLICY.md) - rules for loading external models and scripts

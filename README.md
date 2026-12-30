<div align="center">

# Cradle ⟵⁠(⁠o⁠_⁠O⁠)

**A personal collection of small ideas, experiments, and geeky projects, built one mini at a time.**

[![Tests](https://github.com/Facelessism/cradle/actions/workflows/test.yml/badge.svg)](https://github.com/Facelessism/cradle/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

[**Live Demo**](https://cradle-zeta.vercel.app)

</div>

---

## Badges of Participation

![Nexus Spring of Code](https://img.shields.io/badge/Nexus%20Spring%20of%20Code-NSOC%202026-blue)
![ELUSOC](https://img.shields.io/badge/ELUSOC-Participant-orange)
![WOCS](https://img.shields.io/badge/WOCS-Winter%20of%20Code%20Social-purple)

---

## Table of Contents

- [About](#about)
- [Project Structure](#project-structure)
- [Available Projects](#available-projects)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Setup](#setup)
  - [Running the Landing Page](#running-the-landing-page)
  - [Running Individual Projects](#running-individual-projects)
- [Testing](#testing)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Browser Compatibility](#browser-compatibility)
- [Architecture Documentation](#architecture-documentation)
- [Progressive Web App and Offline Support](#progressive-web-app-and-offline-support)
- [Security and Vulnerability Disclosure](#security-and-vulnerability-disclosure)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [Program Acknowledgement](#program-acknowledgement)
- [License](#license)

---

## About

Cradle is a repository for small ideas, experiments, and lightweight prototypes. It contains runnable demos, short technical notes, and utility scripts intended for rapid iteration and learning.

Each project ("mini") folder includes:

- an `ARCHITECTURE.md` describing the goal, architecture, and how to run or test it,
- a minimal dependency manifest (`requirements.txt`, `package.json`, etc.) where needed,
- example usage or quick demo scripts where possible.

Projects are grouped into categories: `aiml`, `dev-tools`, `editor`, `file-tools`, `games`, `instruments`, `math`, `misc`, and `productivity`.

---

## Project Structure

```text
Cradle/
│
├── .github/
│   ├── ISSUE_TEMPLATE/        # GitHub issue templates
│   ├── workflows/             # GitHub Actions automation workflows
│   └── PULL_REQUEST_TEMPLATE.md
│
├── .vscode/
│   └── settings.json          # Editor workspace settings
│
├── assets/
│   ├── favicon.svg
│   ├── icon-192.png
│   ├── icon-192-maskable.png
│   ├── icon-512.png
│   ├── icon-512-maskable.png
│   └── social-preview.*       # Social preview images
│
├── client/
│   └── src/
│       ├── components/
│       │   └── shared/        # Shared React components
│       ├── styles/            # Client-side styles and design tokens
│       └── utils/             # Client-side utility functions
│
├── data/
│   └── projects.json          # Mini-project registry
│
├── docs/
│   ├── ASSET_PIPELINE.md
│   ├── BUILD_STRATEGY.md
│   ├── MINI_CONTRACT.md
│   └── SHARED_UI_POLICY.md
│
├── projects/
│   ├── aiml/                  # AI and machine learning projects
│   ├── dev-tools/             # Developer utilities and tools
│   ├── editor/                # Creative design and editing tools
│   ├── file-tools/            # File processing utilities
│   ├── games/                 # Interactive browser games
│   ├── instruments/           # Browser-based musical instruments and synths
│   ├── math/                  # Mathematical tools and visualizations
│   ├── misc/                  # Miscellaneous browser utilities
│   └── productivity/          # Productivity and planning tools
│
├── schemas/
│   ├── project-entry.schema.json
│   └── projects-registry.schema.json
│
├── scripts/                   # Project generation and validation scripts
├── src/                       # Shared UI components and design tokens
├── tests/                     # Automated tests and validation suites
│
├── .gitignore
├── .lighthouserc.json
├── .node-version
├── .nvmrc
├── .prettierignore
├── .prettierrc
├── 404.html                   # Custom not-found page
├── ARCHITECTURE.md            # Repository architecture overview
├── ARCHITECTURE_TEMPLATE.md   # Mini-project architecture template
├── CODE_OF_CONDUCT.md         # Community participation guidelines
├── CONTRIBUTING.md            # Contribution guidelines
├── CREDENTIALS_AND_SECRETS.md # Credentials and secrets guidance
├── index.html                 # Main landing page
├── LICENSE                    # Project license
├── manifest.json              # Application manifest
├── manifest.webmanifest       # Web app manifest
├── package.json               # Project scripts and dependencies
├── package-lock.json          # Locked dependency versions
├── README.md                  # Project overview and documentation
├── RELEASE_INTEGRITY.md       # Release integrity guidance
├── robots.txt                 # Search engine crawling rules
├── script.js                  # Landing page logic and search
├── SECURE_DEPLOYMENT_CHECKLIST.md
├── SECURITY.md                # Security policy and vulnerability reporting
├── sitemap.xml                # Search engine sitemap
├── STORAGE_POLICY.md          # Storage and conflict-resolution policy
├── style.css                  # Main stylesheet
├── sw.js                      # Service worker
├── TESTING.md                 # Testing instructions
├── THIRD_PARTY_POLICY.md      # External dependency and script policy
├── TROUBLESHOOT.md            # Troubleshooting guide
└── vercel.json                # Vercel deployment configuration
```

> **Note:** `.git/` is intentionally omitted because it contains Git's internal repository metadata.

---

## Available Projects

| Name                          | Category     | Link                                                                                                       |
| ----------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------- |
| 2048 Game                     | games        | [projects/games/2048-game/](projects/games/2048-game/)                                                     |
| Adsr Synth Studio             | instruments  | [projects/instruments/adsr-synth-studio/](projects/instruments/adsr-synth-studio/)                         |
| Advanced QR Code Generator    | productivity | [projects/productivity/advanced-qr-code-generator/](projects/productivity/advanced-qr-code-generator/)     |
| AI Circuit Builder            | aiml         | [projects/aiml/ai-circuit-builder/](projects/aiml/ai-circuit-builder/)                                     |
| API Response Inspector        | dev-tools    | [projects/dev-tools/api-response-inspector/](projects/dev-tools/api-response-inspector/)                   |
| ASCII Camera                  | misc         | [projects/misc/ascii-camera/](projects/misc/ascii-camera/)                                                 |
| Attendance Tracker            | productivity | [projects/productivity/attendance-tracker/](projects/productivity/attendance-tracker/)                     |
| Audio Spectrogram Analyzer    | misc         | [projects/misc/audio-spectrogram-analyzer/](projects/misc/audio-spectrogram-analyzer/)                     |
| Audio Waveform Generator      | misc         | [projects/misc/audio-waveform-generator/](projects/misc/audio-waveform-generator/)                         |
| Avatar Creator                | misc         | [projects/misc/avatar-creator/](projects/misc/avatar-creator/)                                             |
| Binary Hex Inspector          | file-tools   | [projects/file-tools/binary-hex-inspector/](projects/file-tools/binary-hex-inspector/)                     |
| Brain Dump Collector          | productivity | [projects/productivity/brain-dump-collector/](projects/productivity/brain-dump-collector/)                 |
| Browser Storage Inspector     | dev-tools    | [projects/dev-tools/browser-storage-inspector/](projects/dev-tools/browser-storage-inspector/)             |
| Cannon Shooting               | games        | [projects/games/cannon-shooting/](projects/games/cannon-shooting/)                                         |
| Cellular Automata Lab         | games        | [projects/games/cellular-automata-lab/](projects/games/cellular-automata-lab/)                             |
| Chess                         | games        | [projects/games/chess/](projects/games/chess/)                                                             |
| Clustering Explorer           | aiml         | [projects/aiml/clustering-explorer/](projects/aiml/clustering-explorer/)                                   |
| Collaborative Whiteboard      | misc         | [projects/misc/collaborative-whiteboard/](projects/misc/collaborative-whiteboard/)                         |
| Color Contrast Checker        | dev-tools    | [projects/dev-tools/color-contrast-checker/](projects/dev-tools/color-contrast-checker/)                   |
| Color Palette Generator       | editor       | [projects/editor/color-palette-generator/](projects/editor/color-palette-generator/)                       |
| CPU Emulator                  | dev-tools    | [projects/dev-tools/cpu-emulator/](projects/dev-tools/cpu-emulator/)                                       |
| Cron Expression Visualizer    | dev-tools    | [projects/dev-tools/cron-expression-visualizer/](projects/dev-tools/cron-expression-visualizer/)           |
| CSS Clamp Calculator          | dev-tools    | [projects/dev-tools/css-clamp-calculator/](projects/dev-tools/css-clamp-calculator/)                       |
| CSS Gradient Generator        | editor       | [projects/editor/css-gradient-generator/](projects/editor/css-gradient-generator/)                         |
| CSS Grid Generator            | dev-tools    | [projects/dev-tools/css-grid-generator/](projects/dev-tools/css-grid-generator/)                           |
| CSS Layout Sandbox            | editor       | [projects/editor/css-layout-sandbox/](projects/editor/css-layout-sandbox/)                                 |
| CSS Shape Designer            | editor       | [projects/editor/css-shape-designer/](projects/editor/css-shape-designer/)                                 |
| CSV Data Cleaner              | file-tools   | [projects/file-tools/csv-data-cleaner/](projects/file-tools/csv-data-cleaner/)                             |
| Cyberpunk Pixel Art Generator | misc         | [projects/misc/cyberpunk-pixel-art-generator/](projects/misc/cyberpunk-pixel-art-generator/)               |
| Deep Work Tracker             | productivity | [projects/productivity/deep-work-tracker/](projects/productivity/deep-work-tracker/)                       |
| Dot Game                      | games        | [projects/games/dot-game/](projects/games/dot-game/)                                                       |
| Encoding Toolkit              | dev-tools    | [projects/dev-tools/encoding-toolkit/](projects/dev-tools/encoding-toolkit/)                               |
| Exif Metadata Stripper        | file-tools   | [projects/file-tools/exif-metadata-stripper/](projects/file-tools/exif-metadata-stripper/)                 |
| Feature Flag Playground       | dev-tools    | [projects/dev-tools/feature-flag-playground/](projects/dev-tools/feature-flag-playground/)                 |
| File Difference Visualizer    | file-tools   | [projects/file-tools/file-difference-visualizer/](projects/file-tools/file-difference-visualizer/)         |
| Finite Automaton Builder      | math         | [projects/math/finite-automaton-builder/](projects/math/finite-automaton-builder/)                         |
| Flashcard Study               | productivity | [projects/productivity/flashcard-study/](projects/productivity/flashcard-study/)                           |
| Fourier Series Visualizer     | math         | [projects/math/fourier-series-visualizer/](projects/math/fourier-series-visualizer/)                       |
| Fractal Mandelbrot Explorer   | math         | [projects/math/fractal-mandelbrot-explorer/](projects/math/fractal-mandelbrot-explorer/)                   |
| Graph Theory Explorer         | math         | [projects/math/graph-theory-explorer/](projects/math/graph-theory-explorer/)                               |
| Guitar                        | instruments  | [projects/instruments/guitar/](projects/instruments/guitar/)                                               |
| Guzheng                       | instruments  | [projects/instruments/guzheng/](projects/instruments/guzheng/)                                             |
| Http Cors Simulator           | dev-tools    | [projects/dev-tools/http-cors-simulator/](projects/dev-tools/http-cors-simulator/)                         |
| Image Classifier              | aiml         | [projects/aiml/image-classifier/](projects/aiml/image-classifier/)                                         |
| Image Metadata Explorer       | file-tools   | [projects/file-tools/image-metadata-explorer/](projects/file-tools/image-metadata-explorer/)               |
| Invoice Generator             | productivity | [projects/productivity/invoice-generator/](projects/productivity/invoice-generator/)                       |
| JSON Converter                | dev-tools    | [projects/dev-tools/json-converter/](projects/dev-tools/json-converter/)                                   |
| JSON Tree Viewer              | dev-tools    | [projects/dev-tools/json-tree-viewer/](projects/dev-tools/json-tree-viewer/)                               |
| Jwt Token Inspector           | dev-tools    | [projects/dev-tools/jwt-token-inspector/](projects/dev-tools/jwt-token-inspector/)                         |
| Kanban Sprint Board           | productivity | [projects/productivity/kanban-sprint-board/](projects/productivity/kanban-sprint-board/)                   |
| Knowledge Graph               | productivity | [projects/productivity/knowledge-graph/](projects/productivity/knowledge-graph/)                           |
| Linear Transform Visualizer   | dev-tools    | [projects/dev-tools/linear-transform-visualizer/](projects/dev-tools/linear-transform-visualizer/)         |
| Ludo Game                     | games        | [projects/games/ludo-game/](projects/games/ludo-game/)                                                     |
| Markdown Editor               | editor       | [projects/editor/markdown-editor/](projects/editor/markdown-editor/)                                       |
| Markdown Resume Generator     | editor       | [projects/editor/markdown-resume-generator/](projects/editor/markdown-resume-generator/)                   |
| Matrix Playground             | math         | [projects/math/matrix-playground/](projects/math/matrix-playground/)                                       |
| Meme Generator                | misc         | [projects/misc/meme-generator/](projects/misc/meme-generator/)                                             |
| Memory Flip Game              | games        | [projects/games/memory-flip-game/](projects/games/memory-flip-game/)                                       |
| Monopoly                      | games        | [projects/games/monopoly/](projects/games/monopoly/)                                                       |
| Morse Code Studio             | misc         | [projects/misc/morse-code-studio/](projects/misc/morse-code-studio/)                                       |
| Neural Network Playground     | aiml         | [projects/aiml/neural-network-playground/](projects/aiml/neural-network-playground/)                       |
| Nonogram Puzzle               | games        | [projects/games/nonogram-puzzle/](projects/games/nonogram-puzzle/)                                         |
| Pathfinding Visualizer        | math         | [projects/math/pathfinding-visualizer/](projects/math/pathfinding-visualizer/)                             |
| Perceptron Boundary Lab       | aiml         | [projects/aiml/perceptron-boundary-lab/](projects/aiml/perceptron-boundary-lab/)                           |
| Percussion                    | instruments  | [projects/instruments/percussion/](projects/instruments/percussion/)                                       |
| Periodic Table                | misc         | [projects/misc/periodic-table/](projects/misc/periodic-table/)                                             |
| Piano                         | instruments  | [projects/instruments/piano/](projects/instruments/piano/)                                                 |
| Pomodoro Infinity Timer       | productivity | [projects/productivity/pomodoro-infinity-timer/](projects/productivity/pomodoro-infinity-timer/)           |
| Pomodoro Timer                | productivity | [projects/productivity/pomodoro-timer/](projects/productivity/pomodoro-timer/)                             |
| Prime Sieve Visualizer        | math         | [projects/math/prime-sieve-visualizer/](projects/math/prime-sieve-visualizer/)                             |
| Procedural Dungeon Generator  | games        | [projects/games/procedural-dungeon-generator/](projects/games/procedural-dungeon-generator/)               |
| Reading Progress Tracker      | productivity | [projects/productivity/reading-progress-tracker/](projects/productivity/reading-progress-tracker/)         |
| Regex Railroad Debugger       | dev-tools    | [projects/dev-tools/regex-railroad-debugger/](projects/dev-tools/regex-railroad-debugger/)                 |
| Regex Visualizer              | dev-tools    | [projects/dev-tools/regex-visualizer/](projects/dev-tools/regex-visualizer/)                               |
| Snake Game                    | games        | [projects/games/snake-game/](projects/games/snake-game/)                                                   |
| Sorting Algorithm Visualizer  | math         | [projects/math/sorting-algorithm-visualizer/](projects/math/sorting-algorithm-visualizer/)                 |
| Sound Wave Visualizer         | misc         | [projects/misc/sound-wave-visualizer/](projects/misc/sound-wave-visualizer/)                               |
| Sql Query Sandbox             | dev-tools    | [projects/dev-tools/sql-query-sandbox/](projects/dev-tools/sql-query-sandbox/)                             |
| Stone Paper Scissors Game     | games        | [projects/games/stone-paper-scissors-game/](projects/games/stone-paper-scissors-game/)                     |
| Subnet Cidr Calculator        | dev-tools    | [projects/dev-tools/subnet-cidr-calculator/](projects/dev-tools/subnet-cidr-calculator/)                   |
| Sudoku Solver                 | games        | [projects/games/sudoku-solver/](projects/games/sudoku-solver/)                                             |
| Svg Bezier Playground         | editor       | [projects/editor/svg-bezier-playground/](projects/editor/svg-bezier-playground/)                           |
| Terminal Portfolio Generator  | productivity | [projects/productivity/terminal-portfolio-generator/](projects/productivity/terminal-portfolio-generator/) |
| Text Diff Checker             | dev-tools    | [projects/dev-tools/text-diff-checker/](projects/dev-tools/text-diff-checker/)                             |
| Time Blocking Planner         | productivity | [projects/productivity/time-blocking-planner/](projects/productivity/time-blocking-planner/)               |
| Typing Speed Racer            | games        | [projects/games/typing-speed-racer/](projects/games/typing-speed-racer/)                                   |
| Typing Speed Test             | misc         | [projects/misc/typing-speed-test/](projects/misc/typing-speed-test/)                                       |
| Unit Circle Explorer          | math         | [projects/math/unit-circle-explorer/](projects/math/unit-circle-explorer/)                                 |
| Unit Converter                | productivity | [projects/productivity/unit-converter/](projects/productivity/unit-converter/)                             |
| URL Parser                    | dev-tools    | [projects/dev-tools/url-parser/](projects/dev-tools/url-parser/)                                           |
| Violin                        | instruments  | [projects/instruments/violin/](projects/instruments/violin/)                                               |
| Weather                       | productivity | [projects/productivity/weather/](projects/productivity/weather/)                                           |
| Wordle Clone                  | games        | [projects/games/wordle-clone/](projects/games/wordle-clone/)                                               |

---

## Getting Started

### Prerequisites

| Tool    | Version            | Notes                                                  |
| ------- | ------------------ | ------------------------------------------------------ |
| Node.js | v20.0.0 or higher  | CI and the recommended runtime is v24.x (see `.nvmrc`) |
| npm     | v9.0.0 or higher   | Comes bundled with Node.js                             |
| Python  | 3.x                | Optional, only for serving static files locally        |
| Git     | Any recent version | Needed to clone and contribute                         |

### Setup

1. **Fork** the repository on GitHub, then clone your fork:

   ```bash
   git clone https://github.com/<your-username>/cradle.git
   ```

2. **Open** the project folder:

   ```bash
   cd cradle
   ```

3. **Install** dependencies:

   ```bash
   npm install
   ```

### Running the Landing Page

Pick **one** of the options below.

**Option 1: Python static server (recommended)**

```bash
python -m http.server 8000
```

**Option 2: npm development server**

```bash
npm run dev
```

**Option 3: Open directly**

Open `index.html` in your browser. This works for the landing page, but some features need a real server (see the note below).

Then visit **http://localhost:8000** in your browser.

### Running Individual Projects

Projects that do not use browser-restricted features can be opened directly from their `index.html`.

Projects that use JavaScript modules, Web Workers, or other features restricted under `file://` should be run through a local HTTP server:

```bash
python -m http.server 8000
```

Then visit:

```text
http://localhost:8000/projects/<category>/<project>/
```

For example: [http://localhost:8000/projects/aiml/image-classifier/](http://localhost:8000/projects/aiml/image-classifier/)

---

## Testing

| Command                | What it does                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------- |
| `npm test`             | Runs the automated test suite                                                         |
| `npm run healthcheck`  | Runs the full suite: formatting check, project validations, security audit, and tests |
| `npm run check-format` | Checks code formatting with Prettier                                                  |

For testing strategies, CI validation gates, and how to add new tests, see [TESTING.md](TESTING.md).

---

## Keyboard Shortcuts

The Cradle landing page supports keyboard navigation:

| Shortcut                  | Action                                                                     |
| ------------------------- | -------------------------------------------------------------------------- |
| `/` or `Ctrl+K` / `Cmd+K` | Focus the project search bar                                               |
| `Esc`                     | Clear the active search query and category filters, or close modal dialogs |
| `T`                       | Toggle light / dark theme                                                  |
| `?`                       | Open or close the keyboard shortcuts help dialog                           |

---

## Browser Compatibility

Cradle is built with standard static web technologies (HTML5, CSS Custom Properties, ES6+ JavaScript modules). It runs natively in modern browsers with no build step or transpilation.

### Supported Browsers

| Browser                                | Supported Versions | Key Requirements                                              |
| -------------------------------------- | ------------------ | ------------------------------------------------------------- |
| Chrome / Chromium (Edge, Brave, Opera) | Latest stable      | ES6 Modules, Web Workers, IndexedDB, Web Audio API, Canvas 2D |
| Firefox                                | Latest stable      | ES6 Modules, Web Workers, IndexedDB, Web Audio API, Canvas 2D |
| Safari (macOS / iOS)                   | Safari 14 or newer | ES6 Modules, Web Workers, IndexedDB, Web Audio API, Canvas 2D |

> [!NOTE]
> **Use a local server.** Browsers enforce strict security policies under `file://` for ES6 modules (`<script type="module">`), Web Workers, and `fetch()`. Always run Cradle through a local HTTP server (`python -m http.server 8000` or `npm run dev`) for full feature compatibility.

### API Compatibility and Fallback Matrix

| Browser API                                                   | Used For                                                                                                            | Required?                                  | Fallback Behavior                                                                                                                                                                                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web Workers (`Worker`)                                        | Search filtering (`src/utils/filterWorker.js`), Chess AI (`projects/games/chess/ai-worker.js`)                      | Optional                                   | Search falls back to synchronous main-thread filtering in `script.js`. Chess AI falls back to 2-player local mode with an accessible in-app status notice.                                                                              |
| IndexedDB (`window.indexedDB`)                                | Landing page project registry caching (`CradleDB` in `script.js`)                                                   | Optional                                   | If disabled or blocked (e.g. private browsing), `script.js` catches the error and fetches `data/projects.json` over HTTP on every visit.                                                                                                |
| localStorage (`window.localStorage`)                          | Theme persistence (`scripts/theme.js`), `CradleStorage` (`src/components/ui/storage.js`), project high scores       | Optional                                   | `CradleStorage` wraps all calls in try/catch and falls back to an in-memory map or safe default. Theme falls back to the OS preference (`prefers-color-scheme`) or the default dark theme.                                              |
| Web Audio API (`AudioContext`)                                | Instruments (piano, guitar, violin, guzheng, percussion), audio visualizers, Morse Code Studio                      | Optional / feature-specific                | Uses the `AudioContext \|\| webkitAudioContext` prefix fallback. Handles autoplay-policy blocks by showing an on-screen prompt to enable audio on a user gesture. If unsupported, audio is disabled while visual controls keep working. |
| Canvas 2D (`<canvas>`)                                        | Math visualizers, arcade games (2048, Cannon Shooting), generators (Meme Generator, Avatar Creator), camera utility | Required for visualizer and game rendering | Standard HTML5. If `getContext('2d')` fails, rendering calls are safely bypassed or an on-screen notice is shown.                                                                                                                       |
| Clipboard API (`navigator.clipboard`)                         | Chess PGN/FEN copy buttons, text and resume exporters                                                               | Optional                                   | Uses `navigator.clipboard.writeText()` in secure contexts (HTTPS or localhost). If blocked, shows a fallback status message or alternative text display.                                                                                |
| MediaDevices / Camera (`navigator.mediaDevices.getUserMedia`) | Live video input in ASCII Camera                                                                                    | Required for live camera mode              | Checks for `getUserMedia` support. If denied, unsupported, or served over insecure HTTP, shows an on-screen error banner explaining the requirements.                                                                                   |
| `matchMedia` (`window.matchMedia`)                            | Light/dark theme detection (`prefers-color-scheme: light`)                                                          | Optional                                   | Defaults to the dark theme if unsupported.                                                                                                                                                                                              |

### Progressive Enhancement Principles

- **Feature detection:** check API availability before use (e.g. `'Worker' in window`, `'AudioContext' in window`, `'mediaDevices' in navigator`).
- **Graceful degradation:** non-essential features (caching, off-thread search, sound effects) step down to simpler alternatives (direct fetch, main-thread search, silent mode) without breaking core usability.
- **Explicit user notices:** tools that need hardware or permission-gated APIs (such as the camera) show visible status messages when the API is unavailable.

### Guidance for Contributors

When adding features or browser APIs to Cradle:

1. Use feature detection (e.g. `typeof API !== "undefined"` or `'API' in window`) before calling modern browser capabilities.
2. Provide a graceful fallback, or cleanly disable optional UI controls if an API is missing or permission is denied.
3. Avoid hard runtime dependencies on experimental or non-standard browser APIs.
4. Test under both local HTTP (`http://localhost:8000`) and regular browser environments to confirm fallback paths work.

---

## Architecture Documentation

Every project in Cradle includes an `ARCHITECTURE.md` that explains its folder structure, components, data flow, and design decisions. If you are adding a new project, start from the standardized template at the repository root: [ARCHITECTURE_TEMPLATE.md](ARCHITECTURE_TEMPLATE.md).

Useful references:

| Topic                                                              | Document                                                                                     |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| How to fill in the architecture template                           | [CONTRIBUTING.md](CONTRIBUTING.md)                                                           |
| Testing strategies and CI gates                                    | [TESTING.md](TESTING.md)                                                                     |
| Rules for external dependencies and scripts                        | [THIRD_PARTY_POLICY.md](THIRD_PARTY_POLICY.md)                                               |
| Persistent data storage and conflict resolution                    | [STORAGE_POLICY.md](STORAGE_POLICY.md)                                                       |
| Production hardening and deployment security                       | [SECURE_DEPLOYMENT_CHECKLIST.md](SECURE_DEPLOYMENT_CHECKLIST.md), [SECURITY.md](SECURITY.md) |
| Files, entrypoint, lifecycle, and API rules every mini must follow | [docs/MINI_CONTRACT.md](docs/MINI_CONTRACT.md)                                               |

---

## Progressive Web App and Offline Support

Cradle is an installable Progressive Web App (PWA):

- **Installable:** meets Lighthouse PWA installability requirements with `manifest.webmanifest`, app icons, standalone display mode, and dynamic `theme-color` sync (`#05070d` / `#f5f7fb`).
- **Offline shell and mini caching:** a Service Worker (`sw.js`) precaches the landing page shell and dynamically caches visited minis, so previously opened experiments stay available offline.
- **Privacy and safety first:** media streams (camera, microphone, WebRTC) and sensitive user data or credentials are strictly excluded from caching.
- **Seamless updates:** new deployments are detected automatically, an accessible update toast is shown, and the app refreshes cleanly on confirmation.

---

## Security and Vulnerability Disclosure

Cradle follows a coordinated vulnerability disclosure model.

- **Private reporting:** if you find a vulnerability, please **do not open a public issue**. Report it confidentially via GitHub Private Vulnerability Reporting or by email at `security@cradle.dev` (or the maintainer contact: `facelessism@users.noreply.github.com`).
- **Response SLAs:** acknowledgment within 24 hours. Critical vulnerabilities (CVSS 9.0+) are triaged and mitigated within 48 hours, and high-severity issues within 7 days.
- **Full policy:** the incident response process, CVSS triage matrix, remediation SLAs, and researcher safe-harbor terms are in [SECURITY.md](SECURITY.md).

---

## Troubleshooting

Running into issues? Check the [Troubleshooting Guide](TROUBLESHOOT.md) for common setup, development, and Git problems before opening a new issue.

---

## Contributing

Contributions are welcome! Whether you're fixing bugs, improving documentation, or adding new ideas and experiments, your help is appreciated.

Before you start, please read:

- [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow, coding standards, and pull request process
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community guidelines

---

## Program Acknowledgement

Cradle is proudly participating in the following open-source programs:

| Program                          | Details                                                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **NSOC** (Nexus Spring of Code)  | Cradle is part of Nexus Spring of Code 2026.                                                                          |
| **WOCS** (Winter of Code Social) | Cradle is also participating under WOCS. Issues and pull requests for this program are tracked with the `wocs` label. |
| **ELUSOC**                       | Cradle also carries the ELUSOC participation badge.                                                                   |

Thank you to all the mentors, organizers, and contributors who make these programs possible.

---

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

<div align="center">

If you like Cradle, please consider leaving a star. It really helps! ⭐

</div>

## Available Projects

<!-- projects-table-start -->

| Name                          | Category     | Link                                                                                                       |
| ----------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------- |
| 2048 Game                     | games        | [projects/games/2048-game/](projects/games/2048-game/)                                                     |
| Adsr Synth Studio             | instruments  | [projects/instruments/adsr-synth-studio/](projects/instruments/adsr-synth-studio/)                         |
| Advanced QR Code Generator    | productivity | [projects/productivity/advanced-qr-code-generator/](projects/productivity/advanced-qr-code-generator/)     |
| AI Circuit Builder            | aiml         | [projects/aiml/ai-circuit-builder/](projects/aiml/ai-circuit-builder/)                                     |
| API Response Inspector        | dev-tools    | [projects/dev-tools/api-response-inspector/](projects/dev-tools/api-response-inspector/)                   |
| ASCII Camera                  | misc         | [projects/misc/ascii-camera/](projects/misc/ascii-camera/)                                                 |
| Attendance Tracker            | productivity | [projects/productivity/attendance-tracker/](projects/productivity/attendance-tracker/)                     |
| Audio Spectrogram Analyzer    | misc         | [projects/misc/audio-spectrogram-analyzer/](projects/misc/audio-spectrogram-analyzer/)                     |
| Audio Waveform Generator      | misc         | [projects/misc/audio-waveform-generator/](projects/misc/audio-waveform-generator/)                         |
| Avatar Creator                | misc         | [projects/misc/avatar-creator/](projects/misc/avatar-creator/)                                             |
| Base Codec Lab                | file-tools   | [projects/file-tools/base-codec-lab/](projects/file-tools/base-codec-lab/)                                 |
| Binary Hex Inspector          | file-tools   | [projects/file-tools/binary-hex-inspector/](projects/file-tools/binary-hex-inspector/)                     |
| Bloom Filter Lab              | aiml         | [projects/aiml/bloom-filter-lab/](projects/aiml/bloom-filter-lab/)                                         |
| Brain Dump Collector          | productivity | [projects/productivity/brain-dump-collector/](projects/productivity/brain-dump-collector/)                 |
| Browser Storage Inspector     | dev-tools    | [projects/dev-tools/browser-storage-inspector/](projects/dev-tools/browser-storage-inspector/)             |
| Btree Index Visualizer        | math         | [projects/math/btree-index-visualizer/](projects/math/btree-index-visualizer/)                             |
| Cannon Shooting               | games        | [projects/games/cannon-shooting/](projects/games/cannon-shooting/)                                         |
| Cellular Automata Lab         | games        | [projects/games/cellular-automata-lab/](projects/games/cellular-automata-lab/)                             |
| Chess                         | games        | [projects/games/chess/](projects/games/chess/)                                                             |
| Cidr Subnet Calculator        | dev-tools    | [projects/dev-tools/cidr-subnet-calculator/](projects/dev-tools/cidr-subnet-calculator/)                   |
| Circle Of Fifths Studio       | instruments  | [projects/instruments/circle-of-fifths-studio/](projects/instruments/circle-of-fifths-studio/)             |
| Clustering Explorer           | aiml         | [projects/aiml/clustering-explorer/](projects/aiml/clustering-explorer/)                                   |
| Collaborative Whiteboard      | misc         | [projects/misc/collaborative-whiteboard/](projects/misc/collaborative-whiteboard/)                         |
| Color Contrast Checker        | dev-tools    | [projects/dev-tools/color-contrast-checker/](projects/dev-tools/color-contrast-checker/)                   |
| Color Palette Generator       | editor       | [projects/editor/color-palette-generator/](projects/editor/color-palette-generator/)                       |
| CPU Emulator                  | dev-tools    | [projects/dev-tools/cpu-emulator/](projects/dev-tools/cpu-emulator/)                                       |
| Cron Expression Visualizer    | dev-tools    | [projects/dev-tools/cron-expression-visualizer/](projects/dev-tools/cron-expression-visualizer/)           |
| Csp Policy Builder            | dev-tools    | [projects/dev-tools/csp-policy-builder/](projects/dev-tools/csp-policy-builder/)                           |
| CSS Clamp Calculator          | dev-tools    | [projects/dev-tools/css-clamp-calculator/](projects/dev-tools/css-clamp-calculator/)                       |
| CSS Gradient Generator        | editor       | [projects/editor/css-gradient-generator/](projects/editor/css-gradient-generator/)                         |
| CSS Grid Generator            | dev-tools    | [projects/dev-tools/css-grid-generator/](projects/dev-tools/css-grid-generator/)                           |
| CSS Layout Sandbox            | editor       | [projects/editor/css-layout-sandbox/](projects/editor/css-layout-sandbox/)                                 |
| CSS Shape Designer            | editor       | [projects/editor/css-shape-designer/](projects/editor/css-shape-designer/)                                 |
| CSV Data Cleaner              | file-tools   | [projects/file-tools/csv-data-cleaner/](projects/file-tools/csv-data-cleaner/)                             |
| Cubic Bezier Studio           | editor       | [projects/editor/cubic-bezier-studio/](projects/editor/cubic-bezier-studio/)                               |
| Cyberpunk Pixel Art Generator | misc         | [projects/misc/cyberpunk-pixel-art-generator/](projects/misc/cyberpunk-pixel-art-generator/)               |
| Deep Work Tracker             | productivity | [projects/productivity/deep-work-tracker/](projects/productivity/deep-work-tracker/)                       |
| Dot Game                      | games        | [projects/games/dot-game/](projects/games/dot-game/)                                                       |
| Encoding Toolkit              | dev-tools    | [projects/dev-tools/encoding-toolkit/](projects/dev-tools/encoding-toolkit/)                               |
| Euclidean Rhythm Studio       | instruments  | [projects/instruments/euclidean-rhythm-studio/](projects/instruments/euclidean-rhythm-studio/)             |
| Exif Metadata Stripper        | file-tools   | [projects/file-tools/exif-metadata-stripper/](projects/file-tools/exif-metadata-stripper/)                 |
| Feature Flag Playground       | dev-tools    | [projects/dev-tools/feature-flag-playground/](projects/dev-tools/feature-flag-playground/)                 |
| File Difference Visualizer    | file-tools   | [projects/file-tools/file-difference-visualizer/](projects/file-tools/file-difference-visualizer/)         |
| Finite Automaton Builder      | math         | [projects/math/finite-automaton-builder/](projects/math/finite-automaton-builder/)                         |
| Flashcard Study               | productivity | [projects/productivity/flashcard-study/](projects/productivity/flashcard-study/)                           |
| Fourier Series Visualizer     | math         | [projects/math/fourier-series-visualizer/](projects/math/fourier-series-visualizer/)                       |
| Fractal Mandelbrot Explorer   | math         | [projects/math/fractal-mandelbrot-explorer/](projects/math/fractal-mandelbrot-explorer/)                   |
| Graph Theory Explorer         | math         | [projects/math/graph-theory-explorer/](projects/math/graph-theory-explorer/)                               |
| Guitar                        | instruments  | [projects/instruments/guitar/](projects/instruments/guitar/)                                               |
| Guzheng                       | instruments  | [projects/instruments/guzheng/](projects/instruments/guzheng/)                                             |
| Habit Heatmap Tracker         | productivity | [projects/productivity/habit-heatmap-tracker/](projects/productivity/habit-heatmap-tracker/)               |
| Http Cors Simulator           | dev-tools    | [projects/dev-tools/http-cors-simulator/](projects/dev-tools/http-cors-simulator/)                         |
| Huffman Compression Lab       | file-tools   | [projects/file-tools/huffman-compression-lab/](projects/file-tools/huffman-compression-lab/)               |
| Image Classifier              | aiml         | [projects/aiml/image-classifier/](projects/aiml/image-classifier/)                                         |
| Image Metadata Explorer       | file-tools   | [projects/file-tools/image-metadata-explorer/](projects/file-tools/image-metadata-explorer/)               |
| Invoice Generator             | productivity | [projects/productivity/invoice-generator/](projects/productivity/invoice-generator/)                       |
| Isometric Voxel Builder       | editor       | [projects/editor/isometric-voxel-builder/](projects/editor/isometric-voxel-builder/)                       |
| JSON Converter                | dev-tools    | [projects/dev-tools/json-converter/](projects/dev-tools/json-converter/)                                   |
| JSON Tree Viewer              | dev-tools    | [projects/dev-tools/json-tree-viewer/](projects/dev-tools/json-tree-viewer/)                               |
| Jwt Token Inspector           | dev-tools    | [projects/dev-tools/jwt-token-inspector/](projects/dev-tools/jwt-token-inspector/)                         |
| Kanban Sprint Board           | productivity | [projects/productivity/kanban-sprint-board/](projects/productivity/kanban-sprint-board/)                   |
| Knowledge Graph               | productivity | [projects/productivity/knowledge-graph/](projects/productivity/knowledge-graph/)                           |
| Linear Transform Visualizer   | dev-tools    | [projects/dev-tools/linear-transform-visualizer/](projects/dev-tools/linear-transform-visualizer/)         |
| Ludo Game                     | games        | [projects/games/ludo-game/](projects/games/ludo-game/)                                                     |
| Markdown Editor               | editor       | [projects/editor/markdown-editor/](projects/editor/markdown-editor/)                                       |
| Markdown Resume Generator     | editor       | [projects/editor/markdown-resume-generator/](projects/editor/markdown-resume-generator/)                   |
| Markov Text Lab               | aiml         | [projects/aiml/markov-text-lab/](projects/aiml/markov-text-lab/)                                           |
| Matrix Playground             | math         | [projects/math/matrix-playground/](projects/math/matrix-playground/)                                       |
| Meme Generator                | misc         | [projects/misc/meme-generator/](projects/misc/meme-generator/)                                             |
| Memory Flip Game              | games        | [projects/games/memory-flip-game/](projects/games/memory-flip-game/)                                       |
| Modular Clock Explorer        | math         | [projects/math/modular-clock-explorer/](projects/math/modular-clock-explorer/)                             |
| Monopoly                      | games        | [projects/games/monopoly/](projects/games/monopoly/)                                                       |
| Morse Code Studio             | misc         | [projects/misc/morse-code-studio/](projects/misc/morse-code-studio/)                                       |
| Morse Telegraph Studio        | instruments  | [projects/instruments/morse-telegraph-studio/](projects/instruments/morse-telegraph-studio/)               |
| Naive Bayes Text Lab          | aiml         | [projects/aiml/naive-bayes-text-lab/](projects/aiml/naive-bayes-text-lab/)                                 |
| Neural Network Playground     | aiml         | [projects/aiml/neural-network-playground/](projects/aiml/neural-network-playground/)                       |
| Newton Basin Explorer         | math         | [projects/math/newton-basin-explorer/](projects/math/newton-basin-explorer/)                               |
| Nonogram Puzzle               | games        | [projects/games/nonogram-puzzle/](projects/games/nonogram-puzzle/)                                         |
| Pathfinding Visualizer        | math         | [projects/math/pathfinding-visualizer/](projects/math/pathfinding-visualizer/)                             |
| Perceptron Boundary Lab       | aiml         | [projects/aiml/perceptron-boundary-lab/](projects/aiml/perceptron-boundary-lab/)                           |
| Percussion                    | instruments  | [projects/instruments/percussion/](projects/instruments/percussion/)                                       |
| Periodic Table                | misc         | [projects/misc/periodic-table/](projects/misc/periodic-table/)                                             |
| Piano                         | instruments  | [projects/instruments/piano/](projects/instruments/piano/)                                                 |
| Pitch Spectrogram Studio      | instruments  | [projects/instruments/pitch-spectrogram-studio/](projects/instruments/pitch-spectrogram-studio/)           |
| Pixel Sprite Editor           | editor       | [projects/editor/pixel-sprite-editor/](projects/editor/pixel-sprite-editor/)                               |
| Pomodoro Infinity Timer       | productivity | [projects/productivity/pomodoro-infinity-timer/](projects/productivity/pomodoro-infinity-timer/)           |
| Pomodoro Timeblock Lab        | productivity | [projects/productivity/pomodoro-timeblock-lab/](projects/productivity/pomodoro-timeblock-lab/)             |
| Pomodoro Timer                | productivity | [projects/productivity/pomodoro-timer/](projects/productivity/pomodoro-timer/)                             |
| Prime Sieve Visualizer        | math         | [projects/math/prime-sieve-visualizer/](projects/math/prime-sieve-visualizer/)                             |
| Procedural Dungeon Generator  | games        | [projects/games/procedural-dungeon-generator/](projects/games/procedural-dungeon-generator/)               |
| QR Matrix Encoder             | file-tools   | [projects/file-tools/qr-matrix-encoder/](projects/file-tools/qr-matrix-encoder/)                           |
| Raycaster Maze Lab            | games        | [projects/games/raycaster-maze-lab/](projects/games/raycaster-maze-lab/)                                   |
| Reading Progress Tracker      | productivity | [projects/productivity/reading-progress-tracker/](projects/productivity/reading-progress-tracker/)         |
| Regex Railroad Debugger       | dev-tools    | [projects/dev-tools/regex-railroad-debugger/](projects/dev-tools/regex-railroad-debugger/)                 |
| Regex Visualizer              | dev-tools    | [projects/dev-tools/regex-visualizer/](projects/dev-tools/regex-visualizer/)                               |
| Roc Threshold Lab             | aiml         | [projects/aiml/roc-threshold-lab/](projects/aiml/roc-threshold-lab/)                                       |
| Snake Game                    | games        | [projects/games/snake-game/](projects/games/snake-game/)                                                   |
| Sokoban Warehouse             | games        | [projects/games/sokoban-warehouse/](projects/games/sokoban-warehouse/)                                     |
| Sorting Algorithm Visualizer  | math         | [projects/math/sorting-algorithm-visualizer/](projects/math/sorting-algorithm-visualizer/)                 |
| Sound Wave Visualizer         | misc         | [projects/misc/sound-wave-visualizer/](projects/misc/sound-wave-visualizer/)                               |
| Spaced Repetition Cards       | productivity | [projects/productivity/spaced-repetition-cards/](projects/productivity/spaced-repetition-cards/)           |
| Sql Query Sandbox             | dev-tools    | [projects/dev-tools/sql-query-sandbox/](projects/dev-tools/sql-query-sandbox/)                             |
| Stone Paper Scissors Game     | games        | [projects/games/stone-paper-scissors-game/](projects/games/stone-paper-scissors-game/)                     |
| Subnet Cidr Calculator        | dev-tools    | [projects/dev-tools/subnet-cidr-calculator/](projects/dev-tools/subnet-cidr-calculator/)                   |
| Sudoku Solver                 | games        | [projects/games/sudoku-solver/](projects/games/sudoku-solver/)                                             |
| Svg Bezier Playground         | editor       | [projects/editor/svg-bezier-playground/](projects/editor/svg-bezier-playground/)                           |
| Svg Path Inspector            | editor       | [projects/editor/svg-path-inspector/](projects/editor/svg-path-inspector/)                                 |
| Terminal Portfolio Generator  | productivity | [projects/productivity/terminal-portfolio-generator/](projects/productivity/terminal-portfolio-generator/) |
| Text Diff Checker             | dev-tools    | [projects/dev-tools/text-diff-checker/](projects/dev-tools/text-diff-checker/)                             |
| Tile Merge 2048               | games        | [projects/games/tile-merge-2048/](projects/games/tile-merge-2048/)                                         |
| Time Blocking Planner         | productivity | [projects/productivity/time-blocking-planner/](projects/productivity/time-blocking-planner/)               |
| Typing Speed Racer            | games        | [projects/games/typing-speed-racer/](projects/games/typing-speed-racer/)                                   |
| Typing Speed Test             | misc         | [projects/misc/typing-speed-test/](projects/misc/typing-speed-test/)                                       |
| Unit Circle Explorer          | math         | [projects/math/unit-circle-explorer/](projects/math/unit-circle-explorer/)                                 |
| Unit Converter                | productivity | [projects/productivity/unit-converter/](projects/productivity/unit-converter/)                             |
| Urban Microclimate Sim        | misc         | [projects/misc/urban-microclimate-sim/](projects/misc/urban-microclimate-sim/)                             |
| URL Parser                    | dev-tools    | [projects/dev-tools/url-parser/](projects/dev-tools/url-parser/)                                           |
| Violin                        | instruments  | [projects/instruments/violin/](projects/instruments/violin/)                                               |
| Weather                       | productivity | [projects/productivity/weather/](projects/productivity/weather/)                                           |
| Wordle Clone                  | games        | [projects/games/wordle-clone/](projects/games/wordle-clone/)                                               |

<!-- projects-table-end -->


# Accessibility Regression Audit

Cradle's accessibility audit scans registered mini projects using Playwright and axe-core.

## Features

- Discovers projects from `data/projects.json`.
- Audits all registered projects or one selected project.
- Checks WCAG 2.0, 2.1 and 2.2 A/AA rules.
- Records violation impact, descriptions, help links and affected elements.
- Generates aggregate and individual JSON reports.
- Supports a configured base URL for locally served projects.

## Usage

Run the complete audit:

    npm run audit:a11y

Audit one project:

    npm run audit:a11y -- --project "2048 Game"

Use a locally served project:

    npm run audit:a11y -- --base-url http://localhost:8080

Run accessibility tests:

    npm run test:a11y

## Reports

Reports are generated in `reports/accessibility/`.

The aggregate report is `accessibility-report.json`. Individual project reports contain project-level results.

## Requirements and limitations

Playwright and axe-core must be installed, and a compatible Playwright browser must be available.

Automated checks cannot identify every accessibility issue. Manual keyboard, screen-reader and usability testing is still recommended.

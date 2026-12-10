# Mini Project Runtime Health Monitor

The runtime health monitor checks registered mini projects using the existing
`data/projects.json` registry.

## Features

- Discovers registered projects automatically.
- Validates required `index.html` entry files.
- Checks local scripts, stylesheets, images, and other referenced resources.
- Allows shared assets located inside the repository.
- Detects uncaught browser JavaScript exceptions.
- Records failed local and external resource requests separately.
- Detects HTTP error responses for local resources.
- Measures page loading, DOM content loaded, and load event timings.
- Produces an aggregate health report and individual project reports.

## Commands

Run static checks:

    npm run health:check:static

Run static and browser runtime checks:

    npm run health:check

Run monitor tests:

    npm run test:runtime-health

## Reports

The monitor generates:

- `reports/runtime-health.json` - aggregate health report.
- `reports/projects/<project-name>.json` - individual project reports.

Each report includes the project status, errors, warnings, runtime diagnostics,
resource checks, and available loading metrics.

## Status classification

- `healthy`: all applicable checks completed without blocking errors.
- `unhealthy`: missing entry files, missing local resources, uncaught runtime
  exceptions, or failed local resource requests were detected.
- `unknown`: runtime checks could not be completed, for example when the
  browser is unavailable.

External network failures and browser console messages are retained as
warnings and do not automatically make a project unhealthy.

Static mode validates project files and local resources without launching
a browser. Its results should not be interpreted as full runtime validation.

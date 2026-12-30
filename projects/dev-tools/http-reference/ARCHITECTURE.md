# HTTP Status Codes, Methods & Headers Reference — Architecture

## Goal

Provide an offline, zero-dependency HTTP cheat sheet featuring instant search and class filtering across 1xx–5xx status codes, a safe/idempotent/cacheable HTTP methods matrix, and common request/response headers.

## Folder Structure

```text
projects/dev-tools/http-reference/
├── ARCHITECTURE.md   # Data catalog structure, filtering behavior, and contract compliance
├── httpData.js       # Structured status codes, methods, headers, and filter helpers
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and tables
├── script.js         # Class-tab controller, live search filter, and DOM renderer
└── style.css         # Responsive light/dark theme styling using Cradle tokens
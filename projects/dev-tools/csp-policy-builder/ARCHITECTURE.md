# HTTP Header & CSP Policy Builder — Architecture

## Goal

Provide an offline web-security utility for composing, parsing, deduplicating, and auditing `Content-Security-Policy` headers, exporting clean HTTP header lines and HTML `<meta>` tag snippets with zero external dependencies.

## Folder Structure

```text
projects/dev-tools/csp-policy-builder/
├── ARCHITECTURE.md   # CSP parser, source deduplication, and risk-scoring rules
├── cspEngine.js      # Pure CSP parser, serializer, deduplicator, and security auditor
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and composer
├── script.js         # Interactive directive composer, live audit feed, and clipboard exporters
└── style.css         # Responsive light/dark theme styling using Cradle tokens
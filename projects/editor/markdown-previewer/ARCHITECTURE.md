# Markdown Editor & Live Previewer — Architecture

## Goal

Provide an offline, zero-dependency Markdown editor and live HTML previewer featuring XSS-safe parsing, split/editor/preview/raw-HTML view modes, live document statistics, and `.html`/`.md` downloads.

## Folder Structure

```text
projects/editor/markdown-previewer/
├── ARCHITECTURE.md   # Block/inline Markdown parser design and XSS sanitization rules
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and panes
├── mdParser.js       # Pure Markdown-to-HTML parser, URL sanitizer, and document stats
├── script.js         # View-mode switcher, live preview sync, copy, and file exporters
└── style.css         # Responsive light/dark theme styling using Cradle tokens
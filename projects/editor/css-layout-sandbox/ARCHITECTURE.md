# CSS Flexbox & Grid Layout Sandbox — Architecture

## Goal

Provide a visual CSS Flexbox and CSS Grid playground that lets developers configure container and child item rules interactively, inspect live track guides, and generate clean shorthand-optimized CSS with optional vendor-safe fallbacks.

## Folder Structure

```text
projects/editor/css-layout-sandbox/
├── ARCHITECTURE.md       # Serializer optimization rules and sandbox structure
├── index.html            # Accessible HTML UI with theme toggle and Back to Home link
├── layoutSerializer.js   # Pure CSS rule serializer, shorthand optimizer, and vendor fallback expander
├── script.js             # Live Flexbox/Grid preview stage and child item inspector
└── style.css             # Responsive light/dark theme styling using Cradle tokens
```

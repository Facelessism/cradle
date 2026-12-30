# CSS Grid & Flexbox Layout Lab — Architecture

## Goal

Provide an offline, zero-dependency layout playground where developers toggle between CSS Flexbox and CSS Grid, adjust container properties and spacing in real time, load common UI presets, and copy clean generated CSS snippets.

## Folder Structure

```text
projects/dev-tools/css-layout-lab/
├── ARCHITECTURE.md   # Layout mode switching, preset definitions, and CSS generation design
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and controls
├── script.js         # State sync between form inputs, live container preview, and CSS export
└── style.css         # Responsive light/dark theme styling using Cradle tokens
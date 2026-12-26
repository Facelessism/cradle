# Raycasting 2D-to-3D Maze & Lighting Explorer — Architecture

## Goal

Provide an offline, software-rendered 2D-to-3D raycasting engine using Digital Differential Analysis (DDA) grid traversal, cosine fish-eye distance correction, distance-attenuated shading, and an interactive minimap editor.

## Folder Structure

```text
projects/games/raycaster-maze-lab/
├── ARCHITECTURE.md     # DDA raycasting algorithm, fish-eye correction, and shading model
├── index.html          # Semantic HTML UI with theme toggle, Back to Home link, and canvases
├── raycasterEngine.js  # Pure DDA ray-grid intersection, projection, and collision module
├── script.js           # Animation loop, keyboard/touch controls, and minimap wall editor
└── style.css           # Responsive light/dark theme styling using Cradle tokens
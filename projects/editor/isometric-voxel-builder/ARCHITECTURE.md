# Isometric Voxel & Tile Diorama Builder — Architecture

## Goal

Provide an offline, zero-dependency isometric voxel builder where users place, paint, and erase colored blocks across stacked elevation layers, rotate dioramas in 90-degree increments, persist drafts under `cradle:isometric-voxel-builder:state`, and export crisp SVG or PNG scenes.

## Folder Structure

```text
projects/editor/isometric-voxel-builder/
├── ARCHITECTURE.md   # Isometric projection, painter's sorting, shading, and storage schema
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and builder controls
├── script.js         # Canvas renderer, pointer picking, rotation actions, and SVG/PNG exporters
├── style.css         # Responsive light/dark theme styling using Cradle tokens
└── voxelMath.js      # Pure isometric projection, depth sorting, face shading, rotation, and store
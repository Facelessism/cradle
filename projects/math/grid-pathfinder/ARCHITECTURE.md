# A* & Dijkstra Grid Pathfinding Visualizer — Architecture

## Goal

Provide an interactive, zero-dependency 2D grid pathfinding sandbox comparing A* (with Manhattan, Euclidean, and Octile heuristics), Dijkstra, and Breadth-First Search (BFS) over walls and weighted terrain.

## Folder Structure

```text
projects/math/grid-pathfinder/
├── ARCHITECTURE.md      # Priority-queue search, heuristics, and weighted-cost model
├── index.html           # Accessible HTML UI with theme toggle, Back to Home link, and grid
├── pathfinderEngine.js  # Pure binary-heap priority queue, A*, Dijkstra, BFS, and heuristics
├── script.js            # Pointer brush controller, animated expansion playback, and KPI bar
└── style.css            # Responsive light/dark theme styling using Cradle tokens
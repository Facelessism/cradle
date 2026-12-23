# K-Means & DBSCAN Clustering Explorer — Architecture

## Goal

Provide an interactive unsupervised machine learning laboratory comparing centroid-based **K-Means++** against density-based **DBSCAN** across non-convex distributions, distance metrics, cluster inertia, and silhouette metrics.

## Folder Structure

```text
projects/aiml/clustering-explorer/
├── ARCHITECTURE.md     # Clustering math, metrics, and visualization pipeline
├── clusteringMath.js   # Deterministic K-Means++, DBSCAN, distance metrics, inertia, and silhouette
├── index.html          # Accessible UI with theme toggle, Back to Home link, and hyperparameter controls
├── script.js           # Interactive scatter plot, Voronoi region overlay, and metric renderer
└── style.css           # Responsive light/dark theme styling using Cradle tokens
```

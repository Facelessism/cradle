# Confusion Matrix, ROC Curve & Threshold Lab — Architecture

## Goal

Provide an offline binary-classifier evaluation workbench that lets users adjust probability decision thresholds on synthetic or custom `(label, score)` datasets to inspect confusion matrices, Precision/Recall/F1/MCC metrics, SVG ROC and Precision-Recall curves, and exact trapezoidal AUC.

## Folder Structure

```text
projects/aiml/roc-threshold-lab/
├── ARCHITECTURE.md   # Evaluation metrics, ROC/PR sweep, and trapezoidal AUC formulas
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and SVG charts
├── metricsEngine.js  # Pure confusion matrix, ROC/PR curve, AUC, and optimal-threshold engine
├── script.js         # Threshold slider controller, SVG chart renderer, and dataset editor
└── style.css         # Responsive light/dark theme styling using Cradle tokens
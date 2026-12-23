# HTTP Status, Header & CORS Simulator — Architecture

## Goal

Provide a specification-accurate browser Fetch and Cross-Origin Resource Sharing (CORS) simulator that classifies Simple vs. Preflighted requests, detects wildcard origin + credentials conflicts, audits `Access-Control-Expose-Headers` visibility, and generates valid server response headers.

## Folder Structure

```text
projects/dev-tools/http-cors-simulator/
├── ARCHITECTURE.md    # Fetch/CORS specification rules and architecture
├── corsEvaluator.js   # Pure Fetch CORS classifier, preflight evaluator, and header recommender
├── index.html         # Accessible UI with scenario presets, theme toggle, and Back to Home link
├── script.js          # Interactive simulation controller and trace renderer
└── style.css          # Responsive light/dark theme styling using Cradle tokens
```

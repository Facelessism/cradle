# Regex Railroad & Match Debugger — Architecture

## Goal

Provide an offline regular expression debugger that parses JavaScript regex syntax into a structured AST, renders scalable SVG railroad syntax diagrams, flags catastrophic backtracking hazards, and evaluates capture groups live.

## Folder Structure

```text
projects/dev-tools/regex-railroad-debugger/
├── ARCHITECTURE.md   # AST grammar, railroad layout engine, and ReDoS checks
├── index.html        # Semantic HTML UI with theme toggle and Back to Home link
├── regexAst.js       # Zero-dependency regex AST tokenizer, backtracking analyzer, and SVG renderer
├── script.js         # Live input controller, match highlighter, and capture group inspector
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

# SQL Query Sandbox & Visual Explainer — Architecture

## Goal

Provide an offline relational SQL query sandbox that executes `SELECT`, `INNER JOIN`, `LEFT JOIN`, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY`, `LIMIT`, and aggregate queries (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`) in-memory while visualizing each execution stage.

## Folder Structure

```text
projects/dev-tools/sql-query-sandbox/
├── ARCHITECTURE.md   # Relational pipeline, tokenizer/parser design, and structure
├── index.html        # Semantic HTML layout with schema sidebar, theme toggle, and Back to Home link
├── script.js         # Query runner, execution plan renderer, and CSV/JSON download controller
├── sqlEngine.js      # Zero-dependency SQL lexer, recursive-descent parser, and relational executor
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

# Universal Unit Converter — Architecture

## Goal

Provide an offline, zero-dependency multi-category unit converter supporting Length, Mass, Temperature, Data Storage (SI and binary IEC units), Speed, and Time with live unit swapping, configurable decimal precision, and an all-equivalents comparison grid.

## Folder Structure

```text
projects/misc/unit-converter/
├── ARCHITECTURE.md   # Base-unit normalization model and precision formatting
├── conversions.js    # Pure unit tables, converters, range guards, and formatter
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and grid
├── script.js         # Category tabs, swap handler, live conversion, and clipboard copy
└── style.css         # Responsive light/dark theme styling using Cradle tokens
# SemVer 2.0.0 Range & Resolver Lab — Architecture

## Goal

Provide an offline package-versioning workbench that parses Semantic Versioning 2.0.0 strings, compares precedence with prerelease and build-metadata rules, expands range expressions (`^`, `~`, `>=`, `<`, `||`, hyphen ranges), and resolves the highest matching candidate version.

## Folder Structure

```text
projects/dev-tools/semver-range-lab/
├── ARCHITECTURE.md   # SemVer 2.0.0 lexer, precedence rules, and range expansion design
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and tables
├── script.js         # Live candidate resolver, expanded clause viewer, and comparator controller
├── semverEngine.js   # Pure SemVer 2.0.0 parser, comparator, and range-satisfaction engine
└── style.css         # Responsive light/dark theme styling using Cradle tokens
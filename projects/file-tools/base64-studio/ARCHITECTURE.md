# Base64 & Data URL Studio — Architecture

## Goal

Provide an offline, zero-dependency Base64 / Base64URL encoder and decoder for both multibyte UTF-8 text and local files (as `data:` URLs), with URL-safe and padding toggles, size-overhead badges, image previews, and decoded file downloads.

## Folder Structure

```text
projects/file-tools/base64-studio/
├── ARCHITECTURE.md   # UTF-8 Base64 codec, Data URL conversion, and contract compliance
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and tabs
├── script.js         # Bidirectional UTF-8 Base64 codec, FileReader Data URL handler, and UI
└── style.css         # Responsive light/dark theme styling using Cradle tokens
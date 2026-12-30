# Offline Image Format Converter & Compressor — Architecture

## Goal

Provide a privacy-first, client-side image converter and compressor that transforms images between WebP, JPEG, and PNG via HTML5 Canvas with quality tuning, optional downscaling, and side-by-side size/dimension metrics.

## Folder Structure

```text
projects/file-tools/image-converter/
├── ARCHITECTURE.md   # Canvas conversion pipeline, alpha flattening, and memory cleanup
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and drop zone
├── script.js         # File loader, Canvas toBlob() encoder, preview sync, and downloader
└── style.css         # Responsive light/dark theme styling using Cradle tokens
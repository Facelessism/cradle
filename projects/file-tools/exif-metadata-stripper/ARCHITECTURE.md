# Project Architecture — EXIF & Privacy Metadata Stripper

---

## Overview

EXIF & Privacy Metadata Stripper is a privacy-first browser utility that inspects and removes embedded EXIF, XMP, IPTC, ICC, and comment metadata segments from JPEG, PNG, and WebP images entirely in local memory without uploading files to external servers.

---

## Purpose & Goals

- Strip identifying camera, GPS, and authoring metadata client-side before sharing images
- Preserve JPEG image pixel quality using lossless binary segment removal whenever possible
- Provide readable byte-offset segment inspection and size savings telemetry
- Include synthetic sample generation for safe, offline demonstration and verification

---

## Folder Structure

```text
projects/file-tools/exif-metadata-stripper/
├── ARCHITECTURE.md      # Binary scanning architecture and format pipelines
├── assets/
│   └── favicon.svg      # Project icon asset
├── index.html           # Accessible dropzone UI with theme toggle and Back to Home link
├── metadataCleaner.js   # Binary JPEG segment scanner/stripper and Canvas PNG/WebP fallback
├── script.js            # File drop handler, synthetic EXIF generator, and download controller
└── style.css            # Responsive light/dark theme styling using Cradle tokens
```

---

## System / Project Architecture Overview

`metadataCleaner.js` performs binary container inspection (`0xFFE0`–`0xFFEF`, `0xFFFE` markers for JPEG) to identify and strip metadata chunks without re-encoding pixels, and coordinates Canvas re-export for PNG/WebP files. `script.js` wires drag-and-drop / file picker events from `index.html` to visual segment tables, scrubbed preview comparisons, and one-click download links.

---

## Component Breakdown

| File                 | Responsibility                                                                |
| -------------------- | ----------------------------------------------------------------------------- |
| `index.html`         | Dropzone, aggressive strip option toggle, segment report table, and shared UI |
| `style.css`          | Drag-over states, telemetry cards, and light/dark theme styling               |
| `metadataCleaner.js` | Binary JPEG segment parser/filter and sanitized blob helpers                  |
| `script.js`          | File reading, Canvas fallback for PNG/WebP, synthetic EXIF demo, download UI  |

---

## Data Flow / Execution Flow

```text
User drops image or generates synthetic EXIF sample
        ↓
script.js reads binary ArrayBuffer via FileReader / File.arrayBuffer()
        ↓
metadataCleaner.js parses marker segments (JPEG binary pass) or Canvas re-renders (PNG/WebP)
        ↓
Sanitized Blob + removed marker list + byte savings computed locally
        ↓
script.js updates segment report UI and enables clean Blob download
```

---

## Key Features

- 100% client-side EXIF / XMP / IPTC / COM inspection and removal
- Lossless binary segment filtering for JPEG (`APP1`, `APP13`, `COM`, optional `APP1`–`APP15`)
- Canvas re-encoding strip path for PNG and WebP assets
- Synthetic EXIF test image generator with `BackToHome` and theme support

---

## Technologies Used

| Technology         | Purpose                                                       |
| ------------------ | ------------------------------------------------------------- |
| HTML5 & File API   | Drag-and-drop file input and download links                   |
| CSS3               | Dropzone feedback, report tables, and Cradle theme variables  |
| Vanilla JavaScript | `Uint8Array` / `DataView` binary scanning and Canvas fallback |

---

## File Responsibilities

- **`index.html`**: Renders the dropzone, mode checkboxes, metadata table container, and shared scripts.
- **`metadataCleaner.js`**: Scans JPEG SOI/SOS/marker structure and removes unsafe metadata blocks losslessly.
- **`script.js`**: Coordinates drag/drop input, PNG/WebP Canvas sanitization, sample file generation, and UI feedback.
- **`style.css`**: Styles responsive layout cards, report pills, and dark/light modes.

---

## Design Decisions

- **Lossless JPEG Binary Pass**: Filtering JPEG markers at the byte level avoids generation loss from JPEG re-compression while strictly keeping SOF/DHT/DQT/SOS entropy data intact.

---

## Dependencies

None (uses native TypedArrays, Canvas API, File API, and Cradle shared UI components).

---

## Future Improvements

- Direct binary PNG chunk (`tEXt`, `iTXt`, `zTXt`, `eXIf`) stripper without Canvas re-encoding
- Batch ZIP scrubbing and download for multiple images

---

## Known Limitations

- PNG and WebP cleaning relies on `<canvas>` re-encoding, which may slightly change lossless compression ratios or strip HDR ICC color profiles.

---

## Development Notes

- Serve locally (`npm run dev`) to test module/shared script loading and ObjectURL downloads smoothly.

---

## License & Attribution

- **Project License:** MIT
- **Third-Party Assets:** None.

---

## References

- [JEITA CP-3451 Exif Specification](https://www.cipa.jp/std/documents/download_e.html?DC-008-Translation-2023-E)
- [MDN Web Docs — TypedArray](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/TypedArray)

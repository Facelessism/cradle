# QR Code Matrix Encoder & Error-Correction Inspector — Architecture

## Goal

Provide an offline ISO/IEC 18004 QR Code matrix encoder that converts UTF-8 payloads into scannable Version 1–6 QR symbols using Galois Field $\text{GF}(256)$ Reed-Solomon error correction, visualizes structural module zones, evaluates all 8 ISO data masks, and exports crisp SVG and PNG files.

## Folder Structure

```text
projects/file-tools/qr-matrix-encoder/
├── ARCHITECTURE.md   # GF(256) arithmetic, Reed-Solomon generator, and ISO mask evaluation
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and anatomy toggle
├── qrEncoder.js      # Pure GF(256) math, Reed-Solomon ECC encoder, matrix builder, and SVG exporter
├── script.js         # Interactive Canvas renderer, module role overlay, and SVG/PNG downloaders
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

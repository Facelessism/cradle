# Base64, Base32 & Hex Streaming Codec Lab — Architecture

## Goal

Provide an offline encoding inspector that converts UTF-8 text and raw byte arrays across Base64, Base64URL, Base32 (RFC 4648), and Hex (Base16) with live bit-chunk grouping diagnostics showing zero-padding bits, `=` padding characters, and size overhead.

## Folder Structure

```text
projects/file-tools/base-codec-lab/
├── ARCHITECTURE.md   # Byte-level codec design, padding rules, and bit-chunk diagnostics
├── codecEngine.js    # Pure Base32, Base64/Base64URL, and Hex codecs + chunk diagnostics
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and codecs
├── script.js         # Synchronized multi-codec editor and bit-chunk visualizer
└── style.css         # Responsive light/dark theme styling using Cradle tokens
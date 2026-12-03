# EXIF & Privacy Metadata Stripper — Architecture

## Goal

Provide a privacy-first browser utility that inspects and removes embedded EXIF, XMP, IPTC, and comment metadata from images locally without uploading files to external servers.

## Folder Structure

```text
projects/file-tools/exif-metadata-stripper/
├── ARCHITECTURE.md      # Binary scanning architecture and format pipelines
├── index.html           # Accessible dropzone UI with theme toggle and Back to Home link
├── metadataCleaner.js   # Binary JPEG segment scanner/stripper and Canvas PNG/WebP fallback
├── script.js            # File drop handler, synthetic EXIF generator, and download controller
└── style.css            # Responsive light/dark theme styling using Cradle tokens
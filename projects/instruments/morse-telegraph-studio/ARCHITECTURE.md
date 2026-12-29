# Morse Code Keyer & Audio Telegraph Studio — Architecture

## Goal

Provide an offline International ITU Morse code studio featuring bidirectional text/Morse translation, PARIS-standard WPM timing visualization, Web Audio sine-wave CW playback, and a live straight-key tap decoder.

## Folder Structure

```text
projects/instruments/morse-telegraph-studio/
├── ARCHITECTURE.md   # ITU Morse codec, PARIS WPM timing math, and tap classification rules
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and keyer
├── morseEngine.js    # Pure bidirectional ITU codec, timing timeline builder, and Web Audio player
├── script.js         # Translator sync, timing ribbon renderer, and pointer/Spacebar keyer
└── style.css         # Responsive light/dark theme styling using Cradle tokens
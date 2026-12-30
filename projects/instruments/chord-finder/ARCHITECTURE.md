# Chord & Scale Finder Studio — Architecture

## Goal

Provide an offline music-theory utility for exploring chords and scales across an interactive piano keyboard and 6-string guitar fretboard, with Web Audio polyphonic playback and reverse chord identification.

## Folder Structure

```text
projects/instruments/chord-finder/
├── ARCHITECTURE.md   # Pitch-class theory, fretboard mapping, and Web Audio synthesis
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and views
├── musicTheory.js    # Pure chord/scale builder, reverse identifier, and guitar mapper
├── script.js         # Mode switcher, piano/fretboard renderers, and audio trigger
└── style.css         # Responsive light/dark theme styling using Cradle tokens
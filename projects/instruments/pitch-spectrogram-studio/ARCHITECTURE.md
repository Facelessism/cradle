# Audio Spectrogram & Pitch Tuner Studio — Architecture

## Goal

Provide an offline browser audio spectral analyzer and chromatic tuner that captures live microphone input or internal harmonic oscillators, applies Hann/Hamming spectral windowing, renders a scrolling dB FFT waterfall spectrogram, and estimates fundamental pitch using the YIN autocorrelation algorithm.

## Folder Structure

```text
projects/instruments/pitch-spectrogram-studio/
├── ARCHITECTURE.md   # YIN pitch detection, spectral windowing, and waterfall rendering
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and tuner dial
├── pitchEngine.js    # Pure YIN autocorrelation detector, windowing, and dB-to-RGB colormap engine
├── script.js         # Web Audio AnalyserNode graph, microphone/oscillator switcher, and Canvas loop
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

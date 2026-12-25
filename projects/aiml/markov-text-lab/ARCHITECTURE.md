# Markov Chain Text Generator & Transition Matrix Lab — Architecture

## Goal

Provide an interactive probabilistic language sandbox that trains an order-$k$ word or character Markov chain on user-supplied text, visualizes the normalized sparse transition probability matrix, and generates reproducible text sequences via a seeded Mulberry32 PRNG.

## Folder Structure

```text
projects/aiml/markov-text-lab/
├── ARCHITECTURE.md   # N-gram tokenization, probability normalization, and seeded sampling
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and matrix tables
├── markovEngine.js   # Pure n-gram transition-table builder, normalizer, and Mulberry32 sampler
├── script.js         # Live training/generation controller and trace table renderer
└── style.css         # Responsive light/dark theme styling using Cradle tokens
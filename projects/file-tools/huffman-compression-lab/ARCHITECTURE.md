# Huffman Coding & Shannon Entropy Compression Lab — Architecture

## Goal

Provide an offline information-theory utility that builds optimal prefix-free Huffman trees using a min-priority queue, generates canonical or standard codebooks, compares theoretical Shannon entropy bounds against actual encoded bit lengths, and verifies lossless bitstring round-trips.

## Folder Structure

```text
projects/file-tools/huffman-compression-lab/
├── ARCHITECTURE.md   # Min-heap Huffman tree, canonical coding, and Shannon entropy formulas
├── huffmanEngine.js  # Pure priority-queue tree builder, codebook generator, and encoder/decoder
├── index.html        # Semantic HTML UI with theme toggle, Back to Home link, and codebook view
├── script.js         # Live histogram/codebook renderer and interactive bitstring decoder
└── style.css         # Responsive light/dark theme styling using Cradle tokens
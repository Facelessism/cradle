# Bitwise & Base-Conversion Calculator — Architecture

## Goal

Provide an offline 8/16/32-bit bitwise playground featuring clickable bit-toggle registers, multi-base parsing (`DEC`, `0x` hex, `0b` binary, `0o` octal), signed two's complement interpretation, popcount metrics, and shift/rotate operations.

## Folder Structure

```text
projects/dev-tools/bitwise-calculator/
├── ARCHITECTURE.md   # Width masking, two's complement, and bitwise operation semantics
├── bitwiseEngine.js  # Pure integer parser, base formatter, bit toggler, and ALU evaluator
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and registers
├── script.js         # Interactive bit-button controller, presets, and live base readouts
└── style.css         # Responsive light/dark theme styling using Cradle tokens
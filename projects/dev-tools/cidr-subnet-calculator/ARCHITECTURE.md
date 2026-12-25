# DNS & CIDR Subnet Bitwise Calculator — Architecture

## Goal

Provide an offline networking calculator for IPv4 (32-bit) and IPv6 (128-bit) CIDR blocks using exact `BigInt` bitwise arithmetic to compute network boundaries, subnet masks, wildcard masks, IP membership checks, equal prefix splits, and Variable-Length Subnet Masking (VLSM) allocations.

## Folder Structure

```text
projects/dev-tools/cidr-subnet-calculator/
├── ARCHITECTURE.md   # BigInt bitwise subnet model, IPv6 compression, and VLSM allocator
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and subnet tables
├── script.js         # Live CIDR analyzer, membership tester, and equal/VLSM split controller
├── style.css         # Responsive light/dark theme styling using Cradle tokens
└── subnetMath.js     # Pure BigInt IPv4/IPv6 parser, formatter, bitwise mask, and VLSM engine
```

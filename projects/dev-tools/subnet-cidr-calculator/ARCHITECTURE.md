# Subnet & CIDR Calculator — Architecture

## Goal

Provide a client-side IPv4 and IPv6 CIDR subnetting utility with exact bitwise arithmetic, binary mask visualization, and hierarchical subnet splitting.

## Folder Structure

```text
projects/dev-tools/subnet-cidr-calculator/
├── ARCHITECTURE.md   # Bitwise design and component breakdown
├── cidrMath.js       # Pure 32-bit unsigned IPv4 and 128-bit BigInt IPv6 calculation engine
├── index.html        # Accessible UI with theme toggle and Back to Home link
├── script.js         # Interactive DOM bindings, binary bit renderer, and split-tree controller
└── style.css         # Responsive light/dark theme styling using Cradle tokens
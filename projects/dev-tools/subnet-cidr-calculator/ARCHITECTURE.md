# Project Architecture — Subnet & CIDR Calculator

---

## Overview

Subnet & CIDR Calculator is a client-side IPv4 and IPv6 networking utility that performs exact bitwise arithmetic, visualizes binary subnet masks, calculates usable host ranges, and supports hierarchical subnet splitting directly in the browser.

---

## Purpose & Goals

- Compute IPv4 (32-bit unsigned) and IPv6 (128-bit `BigInt`) subnet boundaries without rounding errors
- Visualize network vs. host bit boundaries interactively with binary mask breakdowns
- Support deterministic subnet splitting into smaller prefix blocks for network planning
- Provide quick copyable telemetry alongside Cradle's theme toggle and navigation chrome

---

## Folder Structure

```text
projects/dev-tools/subnet-cidr-calculator/
├── ARCHITECTURE.md   # Bitwise design and component breakdown
├── assets/
│   └── favicon.svg   # Project icon asset
├── cidrMath.js       # Pure 32-bit unsigned IPv4 and 128-bit BigInt IPv6 calculation engine
├── index.html        # Accessible UI with theme toggle and Back to Home link
├── script.js         # Interactive DOM bindings, binary bit renderer, and split-tree controller
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

---

## System / Project Architecture Overview

`cidrMath.js` implements pure bitwise IPv4 (`>>> 0`) and IPv6 (`BigInt`) address parsing, mask generation, CIDR range calculations, and subnet subdivision. `script.js` binds CIDR inputs and prefix sliders in `index.html` to live metric cards, binary bit grids, and interactive split-subnet trees.

---

## Component Breakdown

| File          | Responsibility                                                             |
| ------------- | -------------------------------------------------------------------------- |
| `index.html`  | CIDR input bar, preset chips, binary bit visualizer, and subnet split view |
| `style.css`   | Color-coded network/host bit styling and responsive card grid              |
| `cidrMath.js` | Pure IPv4 32-bit and IPv6 `BigInt` CIDR parsing, math, and splitting       |
| `script.js`   | DOM updates, preset triggers, and hierarchical subnet tree rendering       |

---

## Data Flow / Execution Flow

```text
User enters CIDR notation (e.g. 192.168.1.0/24 or 2001:db8::/32)
        ↓
script.js invokes cidrMath.js parser
        ↓
cidrMath computes network, broadcast/last address, netmask, wildcard, and host count
        ↓
script.js renders metric cards, color-coded binary bits, and optional split tree
```

---

## Key Features

- Exact IPv4 (32-bit unsigned) and IPv6 (128-bit `BigInt`) CIDR calculations
- Visual binary bit grid separating network prefix bits from host bits
- Hierarchical subnet splitting to plan smaller allocations on demand
- Preset quick-loads, dark/light theme support, and `BackToHome` button

---

## Technologies Used

| Technology         | Purpose                                                     |
| ------------------ | ----------------------------------------------------------- |
| HTML5              | Accessible forms, result grids, and semantic landmarks      |
| CSS3               | Responsive layout and color-coded binary bit cells          |
| Vanilla JavaScript | Unsigned bitwise arithmetic, `BigInt`, and DOM manipulation |

---

## File Responsibilities

- **`index.html`**: Hosts the CIDR input bar, quick preset buttons, metric cards, and shared UI scripts.
- **`cidrMath.js`**: Parses/formats IPv4 & IPv6 addresses, computes subnet ranges, and splits prefixes cleanly.
- **`script.js`**: Synchronizes user input with `cidrMath` outputs and renders binary bit visuals and split trees.
- **`style.css`**: Applies responsive grid rules, readable monospace tables, and light/dark Cradle tokens.

---

## Design Decisions

- **`BigInt` for IPv6**: Standard JS numbers lose precision beyond 53 bits, so `BigInt` is used across all 128-bit IPv6 operations.
- **Unsigned 32-Bit Shifts (`>>> 0`)**: Prevents negative signed integer wrap-around on high IPv4 octets (`>= 128.0.0.0`).

---

## Dependencies

None (uses native JavaScript `BigInt` and Cradle shared UI components).

---

## Future Improvements

- VLSM (Variable Length Subnet Masking) allocation planner
- Export subnet plans as CSV or JSON

---

## Known Limitations

- Subnet split views cap visible child rows for huge IPv6 prefix differences to preserve browser responsiveness.

---

## Development Notes

- Serve locally (`npm run dev`) so Cradle's shared stylesheet and `BackToHome` modules resolve without relative path issues.

---

## License & Attribution

- **Project License:** MIT
- **Third-Party Assets:** None.

---

## References

- [RFC 4632 — Classless Inter-domain Routing (CIDR)](https://datatracker.ietf.org/doc/html/rfc4632)
- [RFC 4291 — IP Version 6 Addressing Architecture](https://datatracker.ietf.org/doc/html/rfc4291)

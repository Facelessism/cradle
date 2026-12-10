# Project Architecture — JWT & Base64URL Token Inspector

---

## Overview

JWT & Base64URL Token Inspector is a privacy-preserving, offline JSON Web Token debugger that decodes Base64URL UTF-8 headers and payloads, translates Unix epoch claims (`iat`, `nbf`, `exp`) into human-readable timestamps, and verifies HMAC-SHA signatures (`HS256`, `HS384`, `HS512`) locally using the browser's Web Crypto API.

---

## Purpose & Goals

- Decode and inspect JWT headers, claims, and signatures completely client-side with zero network transmission
- Verify HMAC-SHA signatures securely via native `crypto.subtle`
- Highlight token status (`valid`, `expired`, `not yet active`, or malformed) cleanly for developers
- Provide deterministic sample token generation for instant offline testing

---

## Folder Structure

```text
projects/dev-tools/jwt-token-inspector/
├── ARCHITECTURE.md   # Security guarantees, Web Crypto flow, and structure
├── assets/
│   └── favicon.svg   # Project icon asset
├── index.html        # Semantic HTML layout with theme toggle and Back to Home link
├── jwtDecoder.js     # Pure Base64URL UTF-8 decoder, claim analyzer, and SubtleCrypto verifier
├── script.js         # Live UI controller, color-coded segment renderer, and sample generator
└── style.css         # Responsive light/dark theme styling using Cradle tokens
```

---

## System / Project Architecture Overview

All cryptographic and decoding logic lives in `jwtDecoder.js`, decoupled from UI presentation. `script.js` captures token edits and secret changes from `index.html`, runs decoding and asynchronous `SubtleCrypto` verification, and updates color-coded header/payload/signature views and claim status banners.

---

## Component Breakdown

| File            | Responsibility                                                        |
| --------------- | --------------------------------------------------------------------- |
| `index.html`    | Token textarea, secret input, decoded JSON panes, and status banner   |
| `style.css`     | Three-part token color highlighting and responsive light/dark styling |
| `jwtDecoder.js` | Base64URL UTF-8 decoding, JSON claim parsing, and HMAC verification   |
| `script.js`     | Event bindings, segment color rendering, and sample token generation  |

---

## Data Flow / Execution Flow

```text
User pastes JWT or enters HMAC secret
        ↓
script.js splits header.payload.signature and calls jwtDecoder.js
        ↓
jwtDecoder decodes UTF-8 JSON and inspects temporal claims (exp, nbf, iat)
        ↓
Web Crypto API (crypto.subtle.importKey + verify) checks HMAC signature
        ↓
script.js renders color-coded token sections, claims table, and verification status
```

---

## Key Features

- Zero-upload Base64URL UTF-8 header and payload decoding
- Human-readable Unix timestamp claim analyzer (`exp`, `nbf`, `iat`)
- Local `HS256` / `HS384` / `HS512` signature verification via `crypto.subtle`
- Sample JWT generator with Cradle theme toggle and `BackToHome` navigation

---

## Technologies Used

| Technology         | Purpose                                                    |
| ------------------ | ---------------------------------------------------------- |
| HTML5              | Accessible forms, code panels, and ARIA live status banner |
| CSS3               | Responsive two-column inspector grid and dark/light themes |
| Vanilla JavaScript | Base64URL encoding/decoding, `TextDecoder`, and DOM logic  |
| Web Crypto API     | Hardware/browser-native HMAC SHA verification              |

---

## File Responsibilities

- **`index.html`**: Defines token input, HMAC secret input, claims table, and shared Cradle component scripts.
- **`jwtDecoder.js`**: Handles Base64URL padding/UTF-8 decoding, epoch claim checks, and Web Crypto HMAC verification.
- **`script.js`**: Synchronizes UI inputs with decoded panels, renders token segment colors, and generates valid demo JWTs.
- **`style.css`**: Styles JSON panels, status alerts, and responsive layout grids.

---

## Design Decisions

- **Client-Side Web Crypto Only**: Delegating HMAC operations to `window.crypto.subtle` avoids custom crypto implementations and ensures secrets never leave the browser.
- **Explicit Error Classification**: Malformed segments, non-JSON headers, and invalid Base64URL strings produce descriptive validation feedback instead of throwing unhandled exceptions.

---

## Dependencies

None (uses native browser APIs, Web Crypto API, and Cradle shared UI components).

---

## Future Improvements

- Read-only inspection of `RS256` / `ES256` public JWK verification
- Copy-ready claim filtering and JSON export

---

## Known Limitations

- Symmetric HMAC algorithms (`HS256`, `HS384`, `HS512`) only; asymmetric RSA/ECDSA signature verification is not included without user-supplied JWKs.

---

## Development Notes

- Web Crypto `crypto.subtle` requires a secure context (`https://` or `localhost` / `127.0.0.1`). Serve locally via `npm run dev`.

---

## License & Attribution

- **Project License:** MIT
- **Third-Party Assets:** None.

---

## References

- [RFC 7519 — JSON Web Token (JWT)](https://datatracker.ietf.org/doc/html/rfc7519)
- [MDN Web Docs — SubtleCrypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto)

# JWT & Base64URL Token Inspector — Architecture

## Goal

Provide a privacy-preserving, offline JSON Web Token (JWT) debugger that decodes Base64URL UTF-8 headers and payloads, translates Unix epoch claims (`iat`, `nbf`, `exp`) into human-readable timestamps, and verifies HMAC-SHA signatures locally via the Web Crypto API.

## Folder Structure

```text
projects/dev-tools/jwt-token-inspector/
├── ARCHITECTURE.md   # Security guarantees, Web Crypto flow, and structure
├── index.html        # Semantic HTML layout with theme toggle and Back to Home link
├── jwtDecoder.js     # Pure Base64URL UTF-8 decoder, claim analyzer, and SubtleCrypto verifier
├── script.js         # Live UI controller, color-coded segment renderer, and sample generator
└── style.css         # Responsive light/dark theme styling using Cradle tokens
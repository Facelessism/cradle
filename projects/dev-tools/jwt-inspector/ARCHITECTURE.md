# JWT Structure Decoder & Claims Inspector — Architecture

## Goal

Provide an offline JSON Web Token (JWT) debugger that Base64URL-decodes headers and payloads locally with zero network calls, formats Unix timestamp claims (`iat`, `nbf`, `exp`), and flags common security misconfigurations.

## Folder Structure

```text
projects/dev-tools/jwt-inspector/
├── ARCHITECTURE.md   # Base64URL decoding, claim validation, and offline-security design
├── index.html        # Accessible HTML UI with theme toggle, Back to Home link, and views
├── jwtParser.js      # Pure Base64URL UTF-8 decoder, 3-segment parser, and claim linter
├── script.js         # Live token parser binding, preset loader, and JSON copy controls
└── style.css         # Responsive light/dark theme styling using Cradle tokens
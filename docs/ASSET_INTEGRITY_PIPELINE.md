# Mini-Project Asset Integrity Pipeline

The asset audit scans mini-project directories and generates a JSON inventory.

## Run the audit

```bash
npm run assets:audit
```

Generate a saved inventory:

```bash
npm run assets:audit -- --output asset-report.json
```

Verify a previously generated inventory:

```bash
npm run assets:audit -- --verify asset-report.json
```

## Checks performed

- SHA-256 content hashing
- Local asset-reference extraction
- Missing local-reference detection
- Duplicate-content detection
- Oversized asset reporting (default threshold: 500 KiB)

The audit is read-only. It does not delete files or automatically compress images.

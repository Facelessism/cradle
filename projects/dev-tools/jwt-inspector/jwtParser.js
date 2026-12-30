export const PRESET_TOKENS = Object.freeze({
    valid: {
        name: "Valid RS256 Session Token",
        token:
            "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6ImtleS0yMDI2LTAxIn0.eyJzdWIiOiJ1c3JfODQyMSIsIm5hbWUiOiJBZGl0eWEgTWFoYWphbiIsInJvbGUiOiJtYWludGFpbmVyIiwiaXNzIjoiY3JhZGxlLmxvY2FsIiwiYXVkIjoiY3JhZGxlLXVpIiwiaWF0IjoxNzY3MDUyODAwLCJleHAiOjE5MjQ5MDQ4MDB9.c2lnbmF0dXJlLWRlbW8tb25seS1ub3QtdmVyaWZpZWQ",
    },
    expired: {
        name: "Expired HS256 Token",
        token:
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfMDA0MiIsIm5hbWUiOiJEZW1vIFVzZXIiLCJpYXQiOjE2MDk0NTkyMDAsImV4cCI6MTYwOTQ2MjgwMH0.ZXhwaXJlZC1zaWduYXR1cmUtZGVtbw",
    },
    algNone: {
        name: "Risky alg: none Token",
        token:
            "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJzdXBlcnVzZXIifQ.",
    },
});

export function base64UrlToBytes(input) {
    const clean = String(input || "").trim();
    if (!clean) {
        return new Uint8Array(0);
    }
    if (!/^[A-Za-z0-9_-]+={0,2}$/.test(clean)) {
        throw new SyntaxError("Token segment contains invalid Base64URL characters.");
    }

    let base64 = clean.replace(/-/g, "+").replace(/_/g, "/");
    const mod = base64.length % 4;
    if (mod === 1) {
        throw new SyntaxError("Invalid Base64URL segment length.");
    }
    if (mod > 0) {
        base64 += "=".repeat(4 - mod);
    }

    if (typeof globalThis.atob === "function") {
        const binary = globalThis.atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    }

    return new Uint8Array(Buffer.from(base64, "base64"));
}

const utf8Decoder = new TextDecoder("utf-8", { fatal: true });

export function decodeBase64UrlUtf8(input) {
    const bytes = base64UrlToBytes(input);
    return utf8Decoder.decode(bytes);
}

export function formatRelativeTime(targetEpochSec, nowEpochSec = Math.floor(Date.now() / 1000)) {
    const delta = Math.round(Number(targetEpochSec) - Number(nowEpochSec));
    const abs = Math.abs(delta);
    const units = [
        { label: "y", sec: 365 * 86400 },
        { label: "d", sec: 86400 },
        { label: "h", sec: 3600 },
        { label: "m", sec: 60 },
        { label: "s", sec: 1 },
    ];
    for (const u of units) {
        if (abs >= u.sec) {
            const value = Math.floor(abs / u.sec);
            return delta >= 0 ? `in ${value}${u.label}` : `${value}${u.label} ago`;
        }
    }
    return "just now";
}

export function evaluateJwtClaims(payload, header, nowEpochSec = Math.floor(Date.now() / 1000)) {
    const findings = [];
    const timestamps = [];

    const alg = String(header?.alg || "").trim();
    if (!alg) {
        findings.push({
            severity: "high",
            code: "missing-alg",
            message: 'Header is missing the "alg" signing algorithm field.',
        });
    } else if (alg.toLowerCase() === "none") {
        findings.push({
            severity: "high",
            code: "insecure-alg-none",
            message: 'Header specifies alg: "none", which disables cryptographic signature verification.',
        });
    }

    const checkEpoch = (claim, label) => {
        if (!Object.prototype.hasOwnProperty.call(payload, claim)) {
            return null;
        }
        const raw = payload[claim];
        if (typeof raw !== "number" || !Number.isFinite(raw)) {
            findings.push({
                severity: "medium",
                code: `invalid-${claim}`,
                message: `Claim "${claim}" must be a numeric Unix epoch timestamp in seconds.`,
            });
            return null;
        }
        const iso = new Date(raw * 1000).toISOString();
        const relative = formatRelativeTime(raw, nowEpochSec);
        timestamps.push({ claim, label, epoch: raw, iso, relative });
        return raw;
    };

    const iat = checkEpoch("iat", "Issued At");
    const nbf = checkEpoch("nbf", "Not Before");
    const exp = checkEpoch("exp", "Expires At");

    let expired = false;
    let notYetValid = false;

    if (exp === null && !findings.some((f) => f.code === "invalid-exp")) {
        findings.push({
            severity: "medium",
            code: "missing-exp",
            message: 'Payload is missing an "exp" expiration claim; token may never expire.',
        });
    } else if (exp !== null && exp <= nowEpochSec) {
        expired = true;
        findings.push({
            severity: "high",
            code: "token-expired",
            message: `Token expired ${formatRelativeTime(exp, nowEpochSec)}.`,
        });
    }

    if (nbf !== null && nbf > nowEpochSec) {
        notYetValid = true;
        findings.push({
            severity: "medium",
            code: "token-not-yet-valid",
            message: `Token is not valid yet (nbf ${formatRelativeTime(nbf, nowEpochSec)}).`,
        });
    }

    if (iat !== null && iat > nowEpochSec + 300) {
        findings.push({
            severity: "low",
            code: "iat-in-future",
            message: 'Claim "iat" is more than 5 minutes in the future.',
        });
    }

    return {
        expired,
        notYetValid,
        timestamps,
        findings,
    };
}

export function parseJwtToken(tokenInput, options = {}) {
    const nowEpochSec =
        typeof options.nowEpochSec === "number"
            ? options.nowEpochSec
            : Math.floor(Date.now() / 1000);

    const raw = String(tokenInput || "")
        .trim()
        .replace(/^Bearer\s+/i, "");

    if (!raw) {
        throw new SyntaxError("Paste a JWT string to inspect.");
    }

    const segments = raw.split(".");
    if (segments.length !== 3) {
        throw new SyntaxError(
            `Expected 3 dot-separated JWT segments (header.payload.signature), got ${segments.length}.`
        );
    }

    const [rawHeader, rawPayload, rawSignature] = segments;
    if (!rawHeader || !rawPayload) {
        throw new SyntaxError("JWT header and payload segments cannot be empty.");
    }

    let headerText;
    let payloadText;
    try {
        headerText = decodeBase64UrlUtf8(rawHeader);
    } catch (err) {
        throw new SyntaxError(`Failed to decode JWT header: ${err.message}`);
    }

    try {
        payloadText = decodeBase64UrlUtf8(rawPayload);
    } catch (err) {
        throw new SyntaxError(`Failed to decode JWT payload: ${err.message}`);
    }

    let header;
    let payload;
    try {
        header = JSON.parse(headerText);
    } catch {
        throw new SyntaxError("JWT header is not valid JSON.");
    }

    try {
        payload = JSON.parse(payloadText);
    } catch {
        throw new SyntaxError("JWT payload is not valid JSON.");
    }

    if (!header || typeof header !== "object" || Array.isArray(header)) {
        throw new SyntaxError("JWT header must be a JSON object.");
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new SyntaxError("JWT payload must be a JSON object.");
    }

    const analysis = evaluateJwtClaims(payload, header, nowEpochSec);

    return {
        raw,
        segments: {
            header: rawHeader,
            payload: rawPayload,
            signature: rawSignature,
        },
        header,
        payload,
        signaturePresent: rawSignature.length > 0,
        ...analysis,
    };
}
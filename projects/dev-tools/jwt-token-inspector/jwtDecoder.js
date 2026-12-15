const HMAC_ALG_MAP = Object.freeze({
    HS256: "SHA-256",
    HS384: "SHA-384",
    HS512: "SHA-512",
});

const STANDARD_CLAIM_NAMES = Object.freeze({
    iss: "Issuer",
    sub: "Subject",
    aud: "Audience",
    exp: "Expiration Time",
    nbf: "Not Before",
    iat: "Issued At",
    jti: "JWT ID",
    scope: "Scope",
    azp: "Authorized Party",
});

const TIMESTAMP_CLAIMS = new Set(["exp", "nbf", "iat", "auth_time"]);

const BASE64URL_REGEX = /^[A-Za-z0-9_-]*$/;

export function base64UrlToUint8Array(base64Url) {
    if (typeof base64Url !== "string" || !base64Url.length) {
        throw new Error("Base64URL segment must be a non-empty string.");
    }

    if (!BASE64URL_REGEX.test(base64Url)) {
        throw new Error("Invalid Base64URL characters detected.");
    }

    const remainder = base64Url.length % 4;
    if (remainder === 1) {
        throw new Error("Invalid Base64URL string length.");
    }

    const base64 = base64Url
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .padEnd(base64Url.length + ((4 - remainder) % 4), "=");

    if (typeof atob === "function") {
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    }

    return new Uint8Array(Buffer.from(base64, "base64"));
}

export function uint8ArrayToBase64Url(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]);
    }
    const base64 =
        typeof btoa === "function"
            ? btoa(binary)
            : Buffer.from(bytes).toString("base64");

    return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeBase64UrlUtf8(base64Url) {
    const bytes = base64UrlToUint8Array(base64Url);
    const decoder = new TextDecoder("utf-8", { fatal: true });
    return decoder.decode(bytes);
}

export function encodeUtf8Base64Url(text) {
    const encoder = new TextEncoder();
    return uint8ArrayToBase64Url(encoder.encode(text));
}

export function formatClaimTimestamp(unixSeconds, referenceMs = Date.now()) {
    if (typeof unixSeconds !== "number" || !Number.isFinite(unixSeconds)) {
        return null;
    }

    const epochMs = unixSeconds * 1000;
    const date = new Date(epochMs);
    if (Number.isNaN(date.getTime())) {
        return null;
    }

    const diffSeconds = Math.round((epochMs - referenceMs) / 1000);
    const absSeconds = Math.abs(diffSeconds);
    let relative;

    if (absSeconds < 60) {
        relative = diffSeconds >= 0 ? `in ${absSeconds}s` : `${absSeconds}s ago`;
    } else if (absSeconds < 3600) {
        const mins = Math.round(absSeconds / 60);
        relative = diffSeconds >= 0 ? `in ${mins}m` : `${mins}m ago`;
    } else if (absSeconds < 86400) {
        const hours = Math.round(absSeconds / 3600);
        relative = diffSeconds >= 0 ? `in ${hours}h` : `${hours}h ago`;
    } else {
        const days = Math.round(absSeconds / 86400);
        relative = diffSeconds >= 0 ? `in ${days}d` : `${days}d ago`;
    }

    return {
        unix: unixSeconds,
        iso: date.toISOString(),
        local: date.toLocaleString(),
        relative,
        isPast: epochMs <= referenceMs,
    };
}

export function evaluateTokenClaims(payload, referenceMs = Date.now()) {
    const entries = Object.entries(payload).map(([key, value]) => {
        const label = STANDARD_CLAIM_NAMES[key] || null;
        const timestamp = TIMESTAMP_CLAIMS.has(key)
            ? formatClaimTimestamp(value, referenceMs)
            : null;

        return {
            key,
            label,
            value,
            timestamp,
        };
    });

    const nowSeconds = Math.floor(referenceMs / 1000);
    const isExpired =
        typeof payload.exp === "number" && Number.isFinite(payload.exp)
            ? nowSeconds >= payload.exp
            : false;
    const isNotYetValid =
        typeof payload.nbf === "number" && Number.isFinite(payload.nbf)
            ? nowSeconds < payload.nbf
            : false;

    return {
        entries,
        isExpired,
        isNotYetValid,
    };
}

export function decodeJwt(token, options = {}) {
    if (typeof token !== "string" || !token.trim()) {
        throw new Error("JWT token must be a non-empty string.");
    }

    const trimmed = token.trim().replace(/^Bearer\s+/i, "");
    const parts = trimmed.split(".");

    if (parts.length !== 3) {
        throw new Error(
            `Malformed JWT: expected 3 dot-separated segments (header.payload.signature), received ${parts.length}.`
        );
    }

    const [rawHeader, rawPayload, rawSignature] = parts;

    if (!rawHeader || !rawPayload) {
        throw new Error("Malformed JWT: header and payload segments cannot be empty.");
    }

    let headerJson;
    let payloadJson;

    try {
        headerJson = decodeBase64UrlUtf8(rawHeader);
    } catch (err) {
        throw new Error(`Malformed JWT header Base64URL encoding: ${err.message}`);
    }

    try {
        payloadJson = decodeBase64UrlUtf8(rawPayload);
    } catch (err) {
        throw new Error(`Malformed JWT payload Base64URL encoding: ${err.message}`);
    }

    let header;
    let payload;

    try {
        header = JSON.parse(headerJson);
    } catch {
        throw new Error("Malformed JWT header: decoded content is not valid JSON.");
    }

    try {
        payload = JSON.parse(payloadJson);
    } catch {
        throw new Error("Malformed JWT payload: decoded content is not valid JSON.");
    }

    if (!header || typeof header !== "object" || Array.isArray(header)) {
        throw new Error("Malformed JWT header: expected a JSON object.");
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("Malformed JWT payload: expected a JSON object.");
    }

    if (rawSignature.length > 0 && !BASE64URL_REGEX.test(rawSignature)) {
        throw new Error("Malformed JWT signature: invalid Base64URL characters.");
    }

    const referenceMs = options.referenceMs ?? Date.now();
    const claims = evaluateTokenClaims(payload, referenceMs);

    return {
        raw: trimmed,
        segments: {
            header: rawHeader,
            payload: rawPayload,
            signature: rawSignature,
        },
        signingInput: `${rawHeader}.${rawPayload}`,
        header,
        payload,
        claims,
    };
}

function getSubtleCrypto() {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) {
        throw new Error("Web Crypto API (crypto.subtle) is unavailable in this environment.");
    }
    return subtle;
}

export async function signJwtHmac(header, payload, secret) {
    const alg = header?.alg || "HS256";
    const hashName = HMAC_ALG_MAP[alg];
    if (!hashName) {
        throw new Error(`Unsupported signing algorithm "${alg}".`);
    }
    if (typeof secret !== "string" || !secret.length) {
        throw new Error("Secret key must be a non-empty string.");
    }

    const subtle = getSubtleCrypto();
    const encoder = new TextEncoder();
    const encodedHeader = encodeUtf8Base64Url(JSON.stringify(header));
    const encodedPayload = encodeUtf8Base64Url(JSON.stringify(payload));
    const signingInput = `${encodedHeader}.${encodedPayload}`;

    const cryptoKey = await subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: { name: hashName } },
        false,
        ["sign"]
    );

    const signatureBuffer = await subtle.sign(
        "HMAC",
        cryptoKey,
        encoder.encode(signingInput)
    );
    const signature = uint8ArrayToBase64Url(new Uint8Array(signatureBuffer));
    return `${signingInput}.${signature}`;
}

export async function verifyJwtSignature(token, secret) {
    const decoded = typeof token === "string" ? decodeJwt(token) : token;
    const alg = decoded.header.alg;

    if (!alg || alg.toLowerCase() === "none") {
        return {
            verified: false,
            alg: alg || "none",
            reason: 'Unsecured token ("alg": "none") has no cryptographic signature.',
        };
    }

    const hashName = HMAC_ALG_MAP[alg];
    if (!hashName) {
        return {
            verified: false,
            alg,
            reason: `Algorithm "${alg}" is not supported for symmetric secret verification (supports HS256, HS384, HS512).`,
        };
    }

    if (!decoded.segments.signature) {
        return {
            verified: false,
            alg,
            reason: "Token is missing a signature segment.",
        };
    }

    if (typeof secret !== "string" || secret.length === 0) {
        return {
            verified: false,
            alg,
            reason: "Enter a secret key to verify the HMAC signature.",
        };
    }

    const subtle = getSubtleCrypto();
    const encoder = new TextEncoder();
    const signatureBytes = base64UrlToUint8Array(decoded.segments.signature);

    const cryptoKey = await subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: { name: hashName } },
        false,
        ["verify"]
    );

    const isValid = await subtle.verify(
        "HMAC",
        cryptoKey,
        signatureBytes,
        encoder.encode(decoded.signingInput)
    );

    return {
        verified: isValid,
        alg,
        reason: isValid
            ? `Signature verified with ${alg} (${hashName}).`
            : `Signature mismatch: token payload or header does not match ${alg} secret.`,
    };
}
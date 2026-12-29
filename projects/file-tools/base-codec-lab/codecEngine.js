export const BASE64_ALPHABET =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
export const BASE64URL_ALPHABET =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const HEX_ALPHABET = "0123456789abcdef";

const BASE64_MAP = buildReverseMap(BASE64_ALPHABET);
const BASE64URL_MAP = buildReverseMap(BASE64URL_ALPHABET);
const BASE32_MAP = buildReverseMap(BASE32_ALPHABET);

export const PRESET_SAMPLES = Object.freeze({
    rfc: {
        name: "RFC 4648 Vector (foobar)",
        text: "foobar",
    },
    hello: {
        name: "ASCII Greeting",
        text: "Hello, Cradle!",
    },
    utf8: {
        name: "Multibyte UTF-8",
        text: "Café 🚀 2026",
    },
    token: {
        name: "API Scope Payload",
        text: "cradle:read+write",
    },
});

function buildReverseMap(alphabet) {
    const map = new Map();
    for (let i = 0; i < alphabet.length; i += 1) {
        map.set(alphabet[i], i);
    }
    return map;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

export function textToBytes(text) {
    return textEncoder.encode(String(text ?? ""));
}

export function bytesToText(bytes) {
    return textDecoder.decode(bytes);
}

export function bytesToBinaryString(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 1) {
        out += bytes[i].toString(2).padStart(8, "0");
    }
    return out;
}

export function encodeHex(bytes, uppercase = false) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 1) {
        out += bytes[i].toString(16).padStart(2, "0");
    }
    return uppercase ? out.toUpperCase() : out;
}

export function decodeHex(hexInput) {
    const clean = String(hexInput ?? "").replace(/\s+/g, "");
    if (clean.length === 0) {
        return new Uint8Array(0);
    }
    if (clean.length % 2 !== 0) {
        throw new SyntaxError("Hex input must contain an even number of hexadecimal digits.");
    }
    if (!/^[0-9a-fA-F]+$/.test(clean)) {
        throw new SyntaxError("Hex input contains non-hexadecimal characters.");
    }
    const bytes = new Uint8Array(clean.length / 2);
    for (let i = 0; i < clean.length; i += 2) {
        bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
    }
    return bytes;
}

export function encodeBase64(bytes, options = {}) {
    const urlSafe = Boolean(options.urlSafe);
    const omitPadding = Boolean(options.omitPadding);
    const alphabet = urlSafe ? BASE64URL_ALPHABET : BASE64_ALPHABET;

    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
        const b0 = bytes[i];
        const hasB1 = i + 1 < bytes.length;
        const hasB2 = i + 2 < bytes.length;
        const b1 = hasB1 ? bytes[i + 1] : 0;
        const b2 = hasB2 ? bytes[i + 2] : 0;

        const triple = (b0 << 16) | (b1 << 8) | b2;
        out += alphabet[(triple >>> 18) & 0x3f];
        out += alphabet[(triple >>> 12) & 0x3f];
        out += hasB1 ? alphabet[(triple >>> 6) & 0x3f] : omitPadding ? "" : "=";
        out += hasB2 ? alphabet[triple & 0x3f] : omitPadding ? "" : "=";
    }
    return out;
}

export function decodeBase64(input, options = {}) {
    const urlSafe = Boolean(options.urlSafe);
    const map = urlSafe ? BASE64URL_MAP : BASE64_MAP;
    let clean = String(input ?? "").replace(/\s+/g, "");

    if (clean.length === 0) {
        return new Uint8Array(0);
    }

    const firstPad = clean.indexOf("=");
    if (firstPad !== -1) {
        const padTail = clean.slice(firstPad);
        if (!/^={1,2}$/.test(padTail)) {
            throw new SyntaxError("Malformed Base64 padding.");
        }
        if (clean.length % 4 !== 0) {
            throw new SyntaxError("Padded Base64 input length must be a multiple of 4.");
        }
        clean = clean.slice(0, firstPad);
    } else if (clean.length % 4 === 1) {
        throw new SyntaxError("Invalid Base64 length (cannot be 4n + 1).");
    }

    const out = [];
    for (let i = 0; i < clean.length; i += 4) {
        const c0 = map.get(clean[i]);
        const c1 = map.get(clean[i + 1]);
        const c2 = i + 2 < clean.length ? map.get(clean[i + 2]) : null;
        const c3 = i + 3 < clean.length ? map.get(clean[i + 3]) : null;

        if (c0 === undefined || c1 === undefined || c2 === undefined || c3 === undefined) {
            throw new SyntaxError(
                `Invalid ${urlSafe ? "Base64URL" : "Base64"} character near index ${i}.`
            );
        }

        const v2 = c2 === null ? 0 : c2;
        const v3 = c3 === null ? 0 : c3;
        const triple = (c0 << 18) | (c1 << 12) | (v2 << 6) | v3;

        out.push((triple >>> 16) & 0xff);
        if (c2 !== null) out.push((triple >>> 8) & 0xff);
        if (c3 !== null) out.push(triple & 0xff);
    }

    return new Uint8Array(out);
}

export function encodeBase32(bytes, options = {}) {
    const omitPadding = Boolean(options.omitPadding);
    let out = "";
    let buffer = 0;
    let bitsInBuffer = 0;

    for (let i = 0; i < bytes.length; i += 1) {
        buffer = (buffer << 8) | bytes[i];
        bitsInBuffer += 8;

        while (bitsInBuffer >= 5) {
            bitsInBuffer -= 5;
            out += BASE32_ALPHABET[(buffer >>> bitsInBuffer) & 0x1f];
        }
    }

    if (bitsInBuffer > 0) {
        out += BASE32_ALPHABET[(buffer << (5 - bitsInBuffer)) & 0x1f];
    }

    if (!omitPadding) {
        while (out.length % 8 !== 0) {
            out += "=";
        }
    }

    return out;
}

export function decodeBase32(input) {
    let clean = String(input ?? "")
        .replace(/\s+/g, "")
        .toUpperCase();

    if (clean.length === 0) {
        return new Uint8Array(0);
    }

    const firstPad = clean.indexOf("=");
    if (firstPad !== -1) {
        const padTail = clean.slice(firstPad);
        if (!/^=+$/.test(padTail)) {
            throw new SyntaxError("Malformed Base32 padding characters.");
        }
        if (clean.length % 8 !== 0) {
            throw new SyntaxError("Padded Base32 input length must be a multiple of 8.");
        }
        clean = clean.slice(0, firstPad);
    }

    const out = [];
    let buffer = 0;
    let bitsInBuffer = 0;

    for (let i = 0; i < clean.length; i += 1) {
        const val = BASE32_MAP.get(clean[i]);
        if (val === undefined) {
            throw new SyntaxError(`Invalid Base32 character "${clean[i]}" at index ${i}.`);
        }
        buffer = (buffer << 5) | val;
        bitsInBuffer += 5;

        if (bitsInBuffer >= 8) {
            bitsInBuffer -= 8;
            out.push((buffer >>> bitsInBuffer) & 0xff);
        }
    }

    return new Uint8Array(out);
}

export function buildBitChunkDiagnostics(bytes, codec = "base64", options = {}) {
    const mode = String(codec || "base64").toLowerCase();
    const groupBits = mode === "base32" ? 5 : mode === "hex" ? 4 : 6;
    const alphabet =
        mode === "base32"
            ? BASE32_ALPHABET
            : mode === "base64url"
                ? BASE64URL_ALPHABET
                : mode === "hex"
                    ? HEX_ALPHABET
                    : BASE64_ALPHABET;

    const rawBits = bytesToBinaryString(bytes);
    const chunks = [];
    let paddingBitsCount = 0;

    for (let i = 0; i < rawBits.length; i += groupBits) {
        const slice = rawBits.slice(i, i + groupBits);
        const padNeeded = groupBits - slice.length;
        paddingBitsCount += padNeeded;
        const paddedSlice = slice.padEnd(groupBits, "0");
        const indexVal = parseInt(paddedSlice, 2);
        chunks.push({
            bits: slice,
            zeroPadBits: padNeeded,
            paddedBits: paddedSlice,
            value: indexVal,
            symbol: alphabet[indexVal],
        });
    }

    const encoded =
        mode === "base32"
            ? encodeBase32(bytes, options)
            : mode === "base64url"
                ? encodeBase64(bytes, { ...options, urlSafe: true })
                : mode === "hex"
                    ? encodeHex(bytes, false)
                    : encodeBase64(bytes, { ...options, urlSafe: false });

    const padCharCount = (encoded.match(/=/g) || []).length;
    const byteCount = bytes.length;
    const overheadBytes = encoded.length - byteCount;
    const overheadPercent = byteCount === 0 ? 0 : (overheadBytes / byteCount) * 100;

    return {
        codec: mode,
        groupBits,
        byteCount,
        rawBitCount: rawBits.length,
        zeroPadBits: paddingBitsCount,
        padCharCount,
        encoded,
        encodedLength: encoded.length,
        overheadBytes,
        overheadPercent,
        chunks,
    };
}

export function encodeByCodec(bytes, codec, options = {}) {
    const mode = String(codec || "base64").toLowerCase();
    if (mode === "hex") return encodeHex(bytes, Boolean(options.uppercase));
    if (mode === "base32") return encodeBase32(bytes, options);
    if (mode === "base64url") return encodeBase64(bytes, { ...options, urlSafe: true });
    return encodeBase64(bytes, { ...options, urlSafe: false });
}

export function decodeByCodec(encodedStr, codec) {
    const mode = String(codec || "base64").toLowerCase();
    if (mode === "hex") return decodeHex(encodedStr);
    if (mode === "base32") return decodeBase32(encodedStr);
    if (mode === "base64url") return decodeBase64(encodedStr, { urlSafe: true });
    return decodeBase64(encodedStr, { urlSafe: false });
}
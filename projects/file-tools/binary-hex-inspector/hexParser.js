const MAGIC_SIGNATURES = Object.freeze([
    {
        name: "PNG Image",
        mime: "image/png",
        offset: 0,
        bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    },
    {
        name: "JPEG Image",
        mime: "image/jpeg",
        offset: 0,
        bytes: [0xff, 0xd8, 0xff],
    },
    {
        name: "GIF89a / GIF87a Image",
        mime: "image/gif",
        offset: 0,
        bytes: [0x47, 0x49, 0x46, 0x38],
    },
    {
        name: "WebP Container (RIFF/WEBP)",
        mime: "image/webp",
        offset: 0,
        bytes: [0x52, 0x49, 0x46, 0x46],
        secondaryOffset: 8,
        secondaryBytes: [0x57, 0x45, 0x42, 0x50],
    },
    {
        name: "PDF Document",
        mime: "application/pdf",
        offset: 0,
        bytes: [0x25, 0x50, 0x44, 0x46, 0x2d],
    },
    {
        name: "ZIP Archive / Office Open XML",
        mime: "application/zip",
        offset: 0,
        bytes: [0x50, 0x4b, 0x03, 0x04],
    },
    {
        name: "GZIP Compressed Stream",
        mime: "application/gzip",
        offset: 0,
        bytes: [0x1f, 0x8b],
    },
    {
        name: "SQLite 3 Database",
        mime: "application/vnd.sqlite3",
        offset: 0,
        bytes: [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33, 0x00],
    },
    {
        name: "WebAssembly Binary (WASM)",
        mime: "application/wasm",
        offset: 0,
        bytes: [0x00, 0x61, 0x73, 0x6d],
    },
    {
        name: "ELF Executable (Linux/Unix)",
        mime: "application/x-executable",
        offset: 0,
        bytes: [0x7f, 0x45, 0x4c, 0x46],
    },
    {
        name: "PE / DOS Executable (MZ)",
        mime: "application/vnd.microsoft.portable-executable",
        offset: 0,
        bytes: [0x4d, 0x5a],
    },
    {
        name: "MP4 / ISO Base Media",
        mime: "video/mp4",
        offset: 4,
        bytes: [0x66, 0x74, 0x79, 0x70],
    },
]);

export function toDataView(input) {
    if (input instanceof DataView) {
        return input;
    }
    if (ArrayBuffer.isView(input)) {
        return new DataView(input.buffer, input.byteOffset, input.byteLength);
    }
    if (input instanceof ArrayBuffer) {
        return new DataView(input);
    }
    throw new TypeError("Input must be an ArrayBuffer, TypedArray, or DataView.");
}

function matchesAtOffset(view, offset, expectedBytes) {
    if (offset < 0 || offset + expectedBytes.length > view.byteLength) {
        return false;
    }
    for (let i = 0; i < expectedBytes.length; i += 1) {
        if (view.getUint8(offset + i) !== expectedBytes[i]) {
            return false;
        }
    }
    return true;
}

export function detectMagicSignature(input) {
    const view = toDataView(input);
    if (view.byteLength === 0) {
        return {
            matched: false,
            name: "Empty Buffer (0 bytes)",
            mime: "application/octet-stream",
            magicHex: "",
        };
    }

    for (const sig of MAGIC_SIGNATURES) {
        const primaryOk = matchesAtOffset(view, sig.offset, sig.bytes);
        if (!primaryOk) continue;

        if (sig.secondaryBytes) {
            const secondaryOk = matchesAtOffset(
                view,
                sig.secondaryOffset,
                sig.secondaryBytes
            );
            if (!secondaryOk) continue;
        }

        const magicHex = sig.bytes
            .map((b) => b.toString(16).toUpperCase().padStart(2, "0"))
            .join(" ");

        return {
            matched: true,
            name: sig.name,
            mime: sig.mime,
            magicHex,
        };
    }

    const previewCount = Math.min(8, view.byteLength);
    const headerBytes = [];
    for (let i = 0; i < previewCount; i += 1) {
        headerBytes.push(view.getUint8(i).toString(16).toUpperCase().padStart(2, "0"));
    }

    return {
        matched: false,
        name: "Unrecognized / Raw Binary Stream",
        mime: "application/octet-stream",
        magicHex: headerBytes.join(" "),
    };
}

export function decodePrimitivesAtOffset(input, byteOffset = 0, littleEndian = true) {
    const view = toDataView(input);
    const offset = Math.floor(Number(byteOffset));
    if (!Number.isInteger(offset) || offset < 0 || offset >= view.byteLength) {
        throw new RangeError(
            `Byte offset ${String(byteOffset)} is out of bounds for buffer of length ${view.byteLength}.`
        );
    }

    const remaining = view.byteLength - offset;
    const uint8 = view.getUint8(offset);
    const int8 = view.getInt8(offset);

    return {
        offset,
        endianness: littleEndian ? "Little-Endian (LE)" : "Big-Endian (BE)",
        remainingBytes: remaining,
        uint8,
        int8,
        binary8: uint8.toString(2).padStart(8, "0"),
        hex8: `0x${uint8.toString(16).toUpperCase().padStart(2, "0")}`,
        uint16: remaining >= 2 ? view.getUint16(offset, littleEndian) : null,
        int16: remaining >= 2 ? view.getInt16(offset, littleEndian) : null,
        uint32: remaining >= 4 ? view.getUint32(offset, littleEndian) : null,
        int32: remaining >= 4 ? view.getInt32(offset, littleEndian) : null,
        float32: remaining >= 4 ? view.getFloat32(offset, littleEndian) : null,
        uint64:
            remaining >= 8 ? view.getBigUint64(offset, littleEndian).toString() : null,
        int64:
            remaining >= 8 ? view.getBigInt64(offset, littleEndian).toString() : null,
        float64: remaining >= 8 ? view.getFloat64(offset, littleEndian) : null,
    };
}

export function formatHexRows(input, options = {}) {
    const view = toDataView(input);
    const bytesPerRow = Math.max(8, Math.min(32, Math.floor(Number(options.bytesPerRow ?? 16))));
    const startOffset = Math.max(0, Math.floor(Number(options.startOffset ?? 0)));
    const maxRows = Math.max(1, Math.floor(Number(options.maxRows ?? 256)));

    const rows = [];
    let cursor = startOffset;

    while (cursor < view.byteLength && rows.length < maxRows) {
        const rowLength = Math.min(bytesPerRow, view.byteLength - cursor);
        const bytes = new Array(rowLength);
        const hexTokens = new Array(rowLength);
        let ascii = "";

        for (let i = 0; i < rowLength; i += 1) {
            const byteVal = view.getUint8(cursor + i);
            bytes[i] = byteVal;
            hexTokens[i] = byteVal.toString(16).toUpperCase().padStart(2, "0");
            ascii += byteVal >= 0x20 && byteVal <= 0x7e ? String.fromCharCode(byteVal) : ".";
        }

        rows.push({
            offset: cursor,
            offsetHex: cursor.toString(16).toUpperCase().padStart(8, "0"),
            bytes,
            hexTokens,
            ascii,
        });

        cursor += rowLength;
    }

    return rows;
}

export function computeByteEntropy(input) {
    const view = toDataView(input);
    if (view.byteLength === 0) return 0;

    const counts = new Uint32Array(256);
    for (let i = 0; i < view.byteLength; i += 1) {
        counts[view.getUint8(i)] += 1;
    }

    let entropy = 0;
    const invLen = 1 / view.byteLength;
    for (let i = 0; i < 256; i += 1) {
        if (counts[i] === 0) continue;
        const p = counts[i] * invLen;
        entropy -= p * Math.log2(p);
    }

    return Math.round(entropy * 1000) / 1000;
}

export async function computeSha256Hex(input) {
    const view = toDataView(input);
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) {
        throw new Error("Web Crypto API (crypto.subtle) is unavailable in this environment.");
    }

    const sliceView = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    const digestBuffer = await subtle.digest("SHA-256", sliceView);
    const digestBytes = new Uint8Array(digestBuffer);

    let hex = "";
    for (let i = 0; i < digestBytes.length; i += 1) {
        hex += digestBytes[i].toString(16).toUpperCase().padStart(2, "0");
    }
    return hex;
}
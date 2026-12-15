const JPEG_SOI = 0xffd8;
const JPEG_EOI = 0xffd9;
const JPEG_SOS = 0xffda;
const JPEG_APP1 = 0xffe1;
const JPEG_APP2 = 0xffe2;
const JPEG_APP12 = 0xffec;
const JPEG_APP13 = 0xffed;
const JPEG_COM = 0xfffe;

const STANDALONE_MARKERS = new Set([
    0xff01,
    0xffd0,
    0xffd1,
    0xffd2,
    0xffd3,
    0xffd4,
    0xffd5,
    0xffd6,
    0xffd7,
    0xffd8,
    0xffd9,
]);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const STRIPPABLE_JPEG_MARKERS = new Set([
    JPEG_APP1,
    JPEG_APP2,
    JPEG_APP12,
    JPEG_APP13,
    JPEG_COM,
]);

function readUint16BE(bytes, offset) {
    return (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint32BE(bytes, offset) {
    return (
        ((bytes[offset] << 24) |
            (bytes[offset + 1] << 16) |
            (bytes[offset + 2] << 8) |
            bytes[offset + 3]) >>>
        0
    );
}

function decodeAscii(bytes, start, end) {
    let out = "";
    const limit = Math.min(bytes.length, end);
    for (let i = start; i < limit; i += 1) {
        const code = bytes[i];
        out += code >= 32 && code <= 126 ? String.fromCharCode(code) : ".";
    }
    return out;
}

export function detectImageFormat(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (bytes.length >= 2 && readUint16BE(bytes, 0) === JPEG_SOI) {
        return "image/jpeg";
    }
    if (
        bytes.length >= 8 &&
        PNG_SIGNATURE.every((sigByte, idx) => bytes[idx] === sigByte)
    ) {
        return "image/png";
    }
    if (
        bytes.length >= 12 &&
        decodeAscii(bytes, 0, 4) === "RIFF" &&
        decodeAscii(bytes, 8, 12) === "WEBP"
    ) {
        return "image/webp";
    }
    return "unknown";
}

function classifyJpegMarker(marker, payloadBytes) {
    if (marker === JPEG_APP1) {
        const header = decodeAscii(payloadBytes, 0, 29);
        if (header.startsWith("Exif")) {
            return { type: "APP1 (EXIF)", category: "EXIF Camera & GPS Metadata", strippable: true };
        }
        if (header.startsWith("http://ns.adobe.com/xap/1.0/")) {
            return { type: "APP1 (XMP)", category: "Adobe XMP Metadata", strippable: true };
        }
        return { type: "APP1", category: "Application Metadata", strippable: true };
    }
    if (marker === JPEG_APP2) {
        return { type: "APP2 (ICC/FPXR)", category: "Extended Profile Metadata", strippable: true };
    }
    if (marker === JPEG_APP12) {
        return { type: "APP12 (Ducky)", category: "Picture Info Metadata", strippable: true };
    }
    if (marker === JPEG_APP13) {
        return { type: "APP13 (IPTC/IRB)", category: "Photoshop / IPTC Metadata", strippable: true };
    }
    if (marker === JPEG_COM) {
        return { type: "COM", category: "Embedded JPEG Comment", strippable: true };
    }
    if (marker === 0xffe0) {
        return { type: "APP0 (JFIF)", category: "JFIF Header", strippable: false };
    }
    return {
        type: `0x${marker.toString(16).toUpperCase()}`,
        category: "Image Frame / Quantization Segment",
        strippable: false,
    };
}

export function scanJpegSegments(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (bytes.length < 4 || readUint16BE(bytes, 0) !== JPEG_SOI) {
        throw new Error("Invalid JPEG buffer: missing SOI (0xFFD8) header.");
    }

    const segments = [
        {
            marker: JPEG_SOI,
            type: "SOI",
            category: "Start of Image",
            offset: 0,
            totalLength: 2,
            strippable: false,
            preview: "",
        },
    ];

    let offset = 2;
    while (offset < bytes.length) {
        if (bytes[offset] !== 0xff) {
            throw new Error(
                `Malformed JPEG stream at byte offset ${offset}: expected 0xFF marker prefix.`
            );
        }

        while (offset + 1 < bytes.length && bytes[offset + 1] === 0xff) {
            offset += 1;
        }

        if (offset + 1 >= bytes.length) {
            throw new Error("Truncated JPEG marker at end of buffer.");
        }

        const marker = readUint16BE(bytes, offset);

        if (marker === JPEG_EOI) {
            segments.push({
                marker,
                type: "EOI",
                category: "End of Image",
                offset,
                totalLength: 2,
                strippable: false,
                preview: "",
            });
            offset += 2;
            break;
        }

        if (marker === JPEG_SOS) {
            if (offset + 4 > bytes.length) {
                throw new Error("Truncated JPEG SOS segment.");
            }
            const remainingLength = bytes.length - offset;
            segments.push({
                marker,
                type: "SOS + Entropy Data",
                category: "Compressed Image Scan",
                offset,
                totalLength: remainingLength,
                strippable: false,
                preview: "",
            });
            break;
        }

        if (STANDALONE_MARKERS.has(marker)) {
            segments.push({
                marker,
                type: `0x${marker.toString(16).toUpperCase()}`,
                category: "Restart / Standalone Marker",
                offset,
                totalLength: 2,
                strippable: false,
                preview: "",
            });
            offset += 2;
            continue;
        }

        if (offset + 4 > bytes.length) {
            throw new Error(`Truncated length header for marker 0x${marker.toString(16)}.`);
        }

        const segmentLength = readUint16BE(bytes, offset + 2);
        if (segmentLength < 2) {
            throw new Error(
                `Invalid JPEG segment length (${segmentLength}) at offset ${offset}.`
            );
        }

        const totalLength = 2 + segmentLength;
        if (offset + totalLength > bytes.length) {
            throw new Error(
                `JPEG segment 0x${marker.toString(16)} extends past end of buffer.`
            );
        }

        const payload = bytes.subarray(offset + 4, offset + totalLength);
        const meta = classifyJpegMarker(marker, payload);
        const preview = meta.strippable
            ? decodeAscii(payload, 0, Math.min(payload.length, 48))
            : "";

        segments.push({
            marker,
            type: meta.type,
            category: meta.category,
            offset,
            totalLength,
            strippable: meta.strippable,
            preview,
        });

        offset += totalLength;
    }

    return segments;
}

export function stripJpegMetadataBuffer(buffer, options = {}) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    const stripAllApp = Boolean(options.stripAllApp);
    const segments = scanJpegSegments(bytes);

    const keptSlices = [];
    const removedSegments = [];
    let outputLength = 0;

    for (const seg of segments) {
        const isExtraApp =
            stripAllApp && seg.marker >= 0xffe1 && seg.marker <= 0xffef;
        const shouldStrip =
            STRIPPABLE_JPEG_MARKERS.has(seg.marker) || seg.strippable || isExtraApp;

        if (shouldStrip) {
            removedSegments.push(seg);
        } else {
            const slice = bytes.subarray(seg.offset, seg.offset + seg.totalLength);
            keptSlices.push(slice);
            outputLength += slice.length;
        }
    }

    const cleaned = new Uint8Array(outputLength);
    let writeOffset = 0;
    for (const slice of keptSlices) {
        cleaned.set(slice, writeOffset);
        writeOffset += slice.length;
    }

    return {
        format: "image/jpeg",
        method: "binary-segment-strip",
        originalBytes: bytes.length,
        cleanedBytes: cleaned.length,
        bytesRemoved: bytes.length - cleaned.length,
        removedSegments,
        allSegments: segments,
        buffer: cleaned,
    };
}

export function scanPngMetadataChunks(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (
        bytes.length < 8 ||
        !PNG_SIGNATURE.every((sigByte, idx) => bytes[idx] === sigByte)
    ) {
        throw new Error("Invalid PNG buffer signature.");
    }

    const metadataChunkTypes = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);
    const chunks = [];
    let offset = 8;

    while (offset + 12 <= bytes.length) {
        const length = readUint32BE(bytes, offset);
        const type = decodeAscii(bytes, offset + 4, offset + 8);
        const totalLength = 12 + length;
        if (offset + totalLength > bytes.length) {
            break;
        }

        if (metadataChunkTypes.has(type)) {
            const dataStart = offset + 8;
            const preview = decodeAscii(
                bytes,
                dataStart,
                Math.min(dataStart + length, dataStart + 48)
            );
            chunks.push({
                type,
                category: `PNG ${type} Metadata Chunk`,
                offset,
                totalLength,
                strippable: true,
                preview,
            });
        }

        offset += totalLength;
        if (type === "IEND") break;
    }

    return chunks;
}

export function scanWebpMetadataChunks(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (
        bytes.length < 12 ||
        decodeAscii(bytes, 0, 4) !== "RIFF" ||
        decodeAscii(bytes, 8, 12) !== "WEBP"
    ) {
        throw new Error("Invalid WebP RIFF container.");
    }

    const metadataFourCC = new Set(["EXIF", "XMP "]);
    const chunks = [];
    let offset = 12;

    while (offset + 8 <= bytes.length) {
        const fourCC = decodeAscii(bytes, offset, offset + 4);
        const chunkSize =
            (bytes[offset + 4] |
                (bytes[offset + 5] << 8) |
                (bytes[offset + 6] << 16) |
                (bytes[offset + 7] << 24)) >>>
            0;
        const paddedSize = chunkSize + (chunkSize % 2);
        const totalLength = 8 + paddedSize;
        if (offset + totalLength > bytes.length) {
            break;
        }

        if (metadataFourCC.has(fourCC)) {
            chunks.push({
                type: fourCC.trim(),
                category: `WebP ${fourCC.trim()} Metadata Chunk`,
                offset,
                totalLength,
                strippable: true,
                preview: decodeAscii(
                    bytes,
                    offset + 8,
                    Math.min(offset + 8 + chunkSize, offset + 56)
                ),
            });
        }

        offset += totalLength;
    }

    return chunks;
}

export async function reencodeViaCanvas(blob, targetMimeType) {
    if (typeof document === "undefined") {
        throw new Error("Canvas re-encoding requires a browser DOM environment.");
    }

    const objectUrl = URL.createObjectURL(blob);
    try {
        const img = await new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error("Failed to decode image for Canvas fallback."));
            image.src = objectUrl;
        });

        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
            throw new Error("2D Canvas context unavailable.");
        }

        ctx.drawImage(img, 0, 0);

        const cleanBlob = await new Promise((resolve, reject) => {
            canvas.toBlob(
                (result) => {
                    if (!result) {
                        reject(new Error("Canvas failed to serialize cleaned image blob."));
                        return;
                    }
                    resolve(result);
                },
                targetMimeType,
                0.95
            );
        });

        const arrayBuffer = await cleanBlob.arrayBuffer();
        return new Uint8Array(arrayBuffer);
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export async function stripImageMetadata(inputBuffer, options = {}) {
    const bytes =
        inputBuffer instanceof Uint8Array
            ? inputBuffer
            : new Uint8Array(inputBuffer);
    const detectedFormat = detectImageFormat(bytes);

    if (detectedFormat === "image/jpeg") {
        const result = stripJpegMetadataBuffer(bytes, options);
        return {
            ...result,
            blob: new Blob([result.buffer], { type: "image/jpeg" }),
            extension: "jpg",
        };
    }

    if (detectedFormat === "image/png" || detectedFormat === "image/webp") {
        const foundChunks =
            detectedFormat === "image/png"
                ? scanPngMetadataChunks(bytes)
                : scanWebpMetadataChunks(bytes);

        const sourceBlob = new Blob([bytes], { type: detectedFormat });
        const cleanedBuffer = await reencodeViaCanvas(sourceBlob, detectedFormat);

        return {
            format: detectedFormat,
            method: "canvas-reencode-fallback",
            originalBytes: bytes.length,
            cleanedBytes: cleanedBuffer.length,
            bytesRemoved: Math.max(0, bytes.length - cleanedBuffer.length),
            removedSegments: foundChunks,
            allSegments: foundChunks,
            buffer: cleanedBuffer,
            blob: new Blob([cleanedBuffer], { type: detectedFormat }),
            extension: detectedFormat === "image/png" ? "png" : "webp",
        };
    }

    throw new Error(
        "Unsupported file format. Please provide a JPEG, PNG, or WebP image."
    );
}
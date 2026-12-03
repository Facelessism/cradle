import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    detectImageFormat,
    scanJpegSegments,
    stripJpegMetadataBuffer,
} from "../projects/file-tools/exif-metadata-stripper/metadataCleaner.js";

function makeSegment(markerHigh, markerLow, payloadBytes) {
    const length = payloadBytes.length + 2;
    const segment = new Uint8Array(2 + length);
    segment[0] = markerHigh;
    segment[1] = markerLow;
    segment[2] = (length >> 8) & 0xff;
    segment[3] = length & 0xff;
    segment.set(payloadBytes, 4);
    return segment;
}

function concatBytes(arrays) {
    const total = arrays.reduce((sum, arr) => sum + arr.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const arr of arrays) {
        out.set(arr, offset);
        offset += arr.length;
    }
    return out;
}

describe("EXIF & Privacy Metadata Stripper — metadataCleaner.js", () => {
    it("detects JPEG, PNG, and WebP file signatures accurately", () => {
        assert.equal(detectImageFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
        assert.equal(
            detectImageFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
            "image/png"
        );
        const webpHeader = new TextEncoder().encode("RIFF\x24\x00\x00\x00WEBP");
        assert.equal(detectImageFormat(webpHeader), "image/webp");
        assert.equal(detectImageFormat(new Uint8Array([0x00, 0x01, 0x02])), "unknown");
    });

    it("strips APP1 (EXIF/XMP) and COM segments from synthetic JPEG buffers while preserving image scan data", () => {
        const soi = new Uint8Array([0xff, 0xd8]);
        const app0 = makeSegment(0xff, 0xe0, new TextEncoder().encode("JFIF\0\x01\x01\0\0\x01\0\x01\0\0"));
        const app1Exif = makeSegment(
            0xff,
            0xe1,
            new TextEncoder().encode("Exif\0\0GPS_LAT=37.7749;MODEL=TestCam")
        );
        const app1Xmp = makeSegment(
            0xff,
            0xe1,
            new TextEncoder().encode("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>")
        );
        const comSeg = makeSegment(
            0xff,
            0xfe,
            new TextEncoder().encode("Secret author comment")
        );
        const dqtSeg = makeSegment(0xff, 0xdb, new Uint8Array([0x00, 0x10, 0x11, 0x12]));
        const sosAndImageData = new Uint8Array([
            0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00,
            0xaa, 0xbb, 0xcc, 0xdd,
            0xff, 0xd9,
        ]);

        const syntheticJpeg = concatBytes([
            soi,
            app0,
            app1Exif,
            app1Xmp,
            comSeg,
            dqtSeg,
            sosAndImageData,
        ]);

        const result = stripJpegMetadataBuffer(syntheticJpeg);

        assert.equal(result.removedSegments.length, 3);
        assert.deepEqual(
            result.removedSegments.map((s) => s.type),
            ["APP1 (EXIF)", "APP1 (XMP)", "COM"]
        );

        const expectedBytesRemoved = app1Exif.length + app1Xmp.length + comSeg.length;
        assert.equal(result.bytesRemoved, expectedBytesRemoved);
        assert.equal(result.cleanedBytes, syntheticJpeg.length - expectedBytesRemoved);

        const remainingSegments = scanJpegSegments(result.buffer);
        const remainingMarkers = remainingSegments.map((s) => s.marker);
        assert.equal(remainingMarkers.includes(0xffe1), false);
        assert.equal(remainingMarkers.includes(0xfffe), false);
        assert.equal(remainingMarkers.includes(0xffe0), true);
        assert.equal(remainingMarkers.includes(0xffdb), true);
        assert.equal(remainingMarkers.includes(0xffda), true);

        const expectedClean = concatBytes([soi, app0, dqtSeg, sosAndImageData]);
        assert.deepEqual(result.buffer, expectedClean);
    });

    it("throws on non-JPEG or truncated JPEG byte buffers", () => {
        assert.throws(
            () => stripJpegMetadataBuffer(new Uint8Array([0x89, 0x50, 0x4e, 0x47])),
            /missing SOI/i
        );

        const truncatedApp1 = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x20, 0x45, 0x78]);
        assert.throws(
            () => stripJpegMetadataBuffer(truncatedApp1),
            /extends past end of buffer/i
        );
    });
});
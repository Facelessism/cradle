import {
    toDataView,
    detectMagicSignature,
    decodePrimitivesAtOffset,
    formatHexRows,
    computeByteEntropy,
    computeSha256Hex,
} from "./hexParser.js";

const BYTES_PER_ROW = 16;
const ROWS_PER_PAGE = 128;
const PAGE_BYTE_SIZE = BYTES_PER_ROW * ROWS_PER_PAGE;

function buildSampleBuffer(kind) {
    if (kind === "png") {
        const buf = new ArrayBuffer(48);
        const view = new DataView(buf);
        const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        sig.forEach((b, i) => view.setUint8(i, b));
        view.setUint32(8, 13, false);
        [0x49, 0x48, 0x44, 0x52].forEach((b, i) => view.setUint8(12 + i, b));
        view.setUint32(16, 1920, false);
        view.setUint32(20, 1080, false);
        view.setUint8(24, 8);
        view.setUint8(25, 6);
        const note = new TextEncoder().encode("Cradle-PNG-Meta");
        note.forEach((b, i) => view.setUint8(28 + i, b));
        return buf;
    }

    if (kind === "wasm") {
        const bytes = new Uint8Array([
            0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
            0x01, 0x07, 0x01, 0x60, 0x02, 0x7f, 0x7f, 0x01,
            0x7f, 0x03, 0x02, 0x01, 0x00, 0x07, 0x07, 0x01,
            0x03, 0x61, 0x64, 0x64, 0x00, 0x00, 0x0a, 0x09,
        ]);
        return bytes.buffer;
    }

    const buf = new ArrayBuffer(64);
    const view = new DataView(buf);
    view.setUint32(0, 0xdeadbeef, true);
    view.setInt32(4, -42000, true);
    view.setFloat32(8, Math.PI, true);
    view.setFloat64(16, Math.E, true);
    view.setBigUint64(24, 9007199254740993n, true);
    const label = new TextEncoder().encode("CRADLE_BIN_STRUCT_V1");
    label.forEach((b, i) => view.setUint8(32 + i, b));
    return buf;
}

function encodeBase64Preview(view, maxBytes = 96) {
    const len = Math.min(maxBytes, view.byteLength);
    let binary = "";
    for (let i = 0; i < len; i += 1) {
        binary += String.fromCharCode(view.getUint8(i));
    }
    return btoa(binary);
}

function init() {
    const browseBtn = document.getElementById("browse-btn");
    const fileInput = document.getElementById("file-input");
    const pageSelect = document.getElementById("page-select");
    const sigNameEl = document.getElementById("sig-name");
    const sizeEntropyEl = document.getElementById("size-entropy");
    const sha256El = document.getElementById("sha256-readout");
    const cursorBadgeEl = document.getElementById("cursor-badge");
    const dumpContainerEl = document.getElementById("hex-dump-container");
    const endianSelectEl = document.getElementById("endian-select");
    const primitivesListEl = document.getElementById("primitives-list");
    const base64PreviewEl = document.getElementById("base64-preview");
    const copyB64Btn = document.getElementById("copy-b64-btn");
    const sampleBtns = document.querySelectorAll(".chip[data-sample]");

    if (!dumpContainerEl || !primitivesListEl || !pageSelect) return;

    let currentView = toDataView(buildSampleBuffer("struct"));
    let selectedOffset = 0;
    let windowStartOffset = 0;

    function populatePageOptions() {
        pageSelect.replaceChildren();
        const totalPages = Math.max(1, Math.ceil(currentView.byteLength / PAGE_BYTE_SIZE));
        for (let p = 0; p < totalPages; p += 1) {
            const start = p * PAGE_BYTE_SIZE;
            const end = Math.min(currentView.byteLength, start + PAGE_BYTE_SIZE) - 1;
            const opt = document.createElement("option");
            opt.value = String(start);
            opt.textContent = `0x${start.toString(16).toUpperCase().padStart(6, "0")} – 0x${Math.max(
                0,
                end
            )
                .toString(16)
                .toUpperCase()
                .padStart(6, "0")}`;
            pageSelect.appendChild(opt);
        }
        pageSelect.value = String(windowStartOffset);
    }

    function renderPrimitives() {
        primitivesListEl.replaceChildren();
        if (currentView.byteLength === 0) return;

        const safeOffset = Math.max(0, Math.min(currentView.byteLength - 1, selectedOffset));
        selectedOffset = safeOffset;
        const littleEndian = endianSelectEl?.value !== "be";

        if (cursorBadgeEl) {
            cursorBadgeEl.textContent = `Offset 0x${safeOffset
                .toString(16)
                .toUpperCase()
                .padStart(8, "0")} (${safeOffset})`;
        }

        const decoded = decodePrimitivesAtOffset(currentView, safeOffset, littleEndian);
        const rows = [
            ["Uint8 / Hex", `${decoded.uint8} (${decoded.hex8})`],
            ["Int8", String(decoded.int8)],
            ["Binary (8-bit)", decoded.binary8],
            ["Uint16", decoded.uint16 !== null ? String(decoded.uint16) : "Need 2 bytes"],
            ["Int16", decoded.int16 !== null ? String(decoded.int16) : "Need 2 bytes"],
            ["Uint32", decoded.uint32 !== null ? String(decoded.uint32) : "Need 4 bytes"],
            ["Int32", decoded.int32 !== null ? String(decoded.int32) : "Need 4 bytes"],
            [
                "Float32 (IEEE-754)",
                decoded.float32 !== null ? decoded.float32.toPrecision(7) : "Need 4 bytes",
            ],
            ["Uint64 (BigInt)", decoded.uint64 !== null ? decoded.uint64 : "Need 8 bytes"],
            ["Int64 (BigInt)", decoded.int64 !== null ? decoded.int64 : "Need 8 bytes"],
            [
                "Float64 (Double)",
                decoded.float64 !== null ? decoded.float64.toPrecision(12) : "Need 8 bytes",
            ],
        ];

        for (const [label, value] of rows) {
            const row = document.createElement("div");
            row.className = "prim-row";
            const dt = document.createElement("dt");
            dt.textContent = label;
            const dd = document.createElement("dd");
            dd.textContent = value;
            row.append(dt, dd);
            primitivesListEl.appendChild(row);
        }
    }

    function highlightSelection() {
        const prevSelected = dumpContainerEl.querySelectorAll(".is-selected");
        prevSelected.forEach((el) => el.classList.remove("is-selected"));

        const matching = dumpContainerEl.querySelectorAll(
            `[data-offset="${selectedOffset}"]`
        );
        matching.forEach((el) => el.classList.add("is-selected"));
    }

    function renderHexDump() {
        dumpContainerEl.replaceChildren();
        const rows = formatHexRows(currentView, {
            bytesPerRow: BYTES_PER_ROW,
            startOffset: windowStartOffset,
            maxRows: ROWS_PER_PAGE,
        });

        for (const row of rows) {
            const rowEl = document.createElement("div");
            rowEl.className = "hex-row";

            const offsetEl = document.createElement("span");
            offsetEl.className = "hex-offset";
            offsetEl.textContent = row.offsetHex;

            const bytesWrap = document.createElement("div");
            bytesWrap.className = "hex-bytes";

            const asciiWrap = document.createElement("div");
            asciiWrap.className = "ascii-col";

            row.hexTokens.forEach((hexStr, idx) => {
                const byteOffset = row.offset + idx;

                const byteSpan = document.createElement("span");
                byteSpan.className = "byte-cell";
                byteSpan.dataset.offset = String(byteOffset);
                byteSpan.textContent = hexStr;
                if (byteOffset === selectedOffset) {
                    byteSpan.classList.add("is-selected");
                }
                byteSpan.addEventListener("click", () => {
                    selectedOffset = byteOffset;
                    highlightSelection();
                    renderPrimitives();
                });
                bytesWrap.appendChild(byteSpan);

                const asciiSpan = document.createElement("span");
                asciiSpan.className = "ascii-cell";
                asciiSpan.dataset.offset = String(byteOffset);
                asciiSpan.textContent = row.ascii[idx];
                if (byteOffset === selectedOffset) {
                    asciiSpan.classList.add("is-selected");
                }
                asciiSpan.addEventListener("click", () => {
                    selectedOffset = byteOffset;
                    highlightSelection();
                    renderPrimitives();
                });
                asciiWrap.appendChild(asciiSpan);
            });

            rowEl.append(offsetEl, bytesWrap, asciiWrap);
            dumpContainerEl.appendChild(rowEl);
        }
    }

    async function loadBuffer(arrayBuffer) {
        currentView = toDataView(arrayBuffer);
        selectedOffset = 0;
        windowStartOffset = 0;

        const sig = detectMagicSignature(currentView);
        const entropy = computeByteEntropy(currentView);

        if (sigNameEl) {
            sigNameEl.textContent = `${sig.name} (${sig.mime})`;
        }
        if (sizeEntropyEl) {
            sizeEntropyEl.textContent = `${currentView.byteLength.toLocaleString()} bytes • ${entropy.toFixed(
                3
            )} bits/byte`;
        }
        if (base64PreviewEl) {
            base64PreviewEl.textContent = encodeBase64Preview(currentView, 96);
        }

        populatePageOptions();
        renderHexDump();
        renderPrimitives();

        if (sha256El) {
            sha256El.textContent = "Computing SHA-256...";
            try {
                sha256El.textContent = await computeSha256Hex(currentView);
            } catch (err) {
                sha256El.textContent = err.message;
            }
        }
    }

    browseBtn?.addEventListener("click", () => fileInput?.click());

    fileInput?.addEventListener("change", async () => {
        const file = fileInput.files?.[0];
        if (!file) return;
        const buffer = await file.arrayBuffer();
        await loadBuffer(buffer);
        fileInput.value = "";
    });

    pageSelect.addEventListener("change", () => {
        windowStartOffset = Number(pageSelect.value) || 0;
        selectedOffset = windowStartOffset;
        renderHexDump();
        renderPrimitives();
    });

    endianSelectEl?.addEventListener("change", renderPrimitives);

    sampleBtns.forEach((btn) => {
        btn.addEventListener("click", async () => {
            const sampleBuf = buildSampleBuffer(btn.dataset.sample || "struct");
            await loadBuffer(sampleBuf);
        });
    });

    copyB64Btn?.addEventListener("click", async () => {
        if (base64PreviewEl?.textContent && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(base64PreviewEl.textContent);
            const orig = copyB64Btn.textContent;
            copyB64Btn.textContent = "Copied!";
            setTimeout(() => {
                copyB64Btn.textContent = orig;
            }, 1200);
        }
    });

    loadBuffer(buildSampleBuffer("struct"));
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
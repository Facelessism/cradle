import {
    PRESET_SAMPLES,
    textToBytes,
    bytesToText,
    encodeByCodec,
    decodeByCodec,
    buildBitChunkDiagnostics,
} from "./codecEngine.js";

function init() {
    const utf8Input = document.getElementById("utf8-input");
    const codecSelect = document.getElementById("codec-select");
    const omitPaddingToggle = document.getElementById("omit-padding-toggle");
    const statusBanner = document.getElementById("status-banner");
    const diagSummary = document.getElementById("diag-summary");
    const chunksGrid = document.getElementById("chunks-grid");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");

    const outputs = {
        base64: document.getElementById("out-base64"),
        base64url: document.getElementById("out-base64url"),
        base32: document.getElementById("out-base32"),
        hex: document.getElementById("out-hex"),
    };

    const metas = {
        base64: document.getElementById("meta-base64"),
        base64url: document.getElementById("meta-base64url"),
        base32: document.getElementById("meta-base32"),
        hex: document.getElementById("meta-hex"),
    };

    if (!utf8Input || !chunksGrid || !statusBanner) return;

    function renderFromBytes(bytes, skipCodecKey = null) {
        const omitPadding = Boolean(omitPaddingToggle?.checked);
        const activeCodec = codecSelect?.value || "base64";

        for (const key of Object.keys(outputs)) {
            const encoded = encodeByCodec(bytes, key, { omitPadding });
            if (key !== skipCodecKey && outputs[key]) {
                outputs[key].value = encoded;
            }
            if (metas[key]) {
                const overhead = bytes.length === 0 ? 0 : ((encoded.length - bytes.length) / bytes.length) * 100;
                metas[key].textContent = `${encoded.length} chars (${overhead >= 0 ? "+" : ""}${overhead.toFixed(0)}%)`;
            }
        }

        const diag = buildBitChunkDiagnostics(bytes, activeCodec, { omitPadding });
        if (diagSummary) {
            diagSummary.textContent =
                `${diag.byteCount} byte(s) • ${diag.rawBitCount} bits • ${diag.groupBits}-bit chunks • ${diag.zeroPadBits} zero-pad bit(s) • ${diag.padCharCount} "=" pad char(s)`;
        }

        chunksGrid.replaceChildren();
        const maxChunks = 64;
        for (const chunk of diag.chunks.slice(0, maxChunks)) {
            const pill = document.createElement("div");
            pill.className = "chunk-pill";

            const bitsEl = document.createElement("span");
            bitsEl.className = "chunk-bits";
            const dataSpan = document.createTextNode(chunk.bits);
            bitsEl.appendChild(dataSpan);
            if (chunk.zeroPadBits > 0) {
                const padSpan = document.createElement("span");
                padSpan.className = "pad-bit";
                padSpan.textContent = "0".repeat(chunk.zeroPadBits);
                bitsEl.appendChild(padSpan);
            }

            const symEl = document.createElement("strong");
            symEl.className = "chunk-sym";
            symEl.textContent = chunk.symbol;

            const valEl = document.createElement("span");
            valEl.className = "chunk-val";
            valEl.textContent = String(chunk.value);

            pill.append(bitsEl, symEl, valEl);
            chunksGrid.appendChild(pill);
        }

        if (diag.chunks.length > maxChunks) {
            const more = document.createElement("span");
            more.className = "badge";
            more.textContent = `+${diag.chunks.length - maxChunks} more chunks`;
            chunksGrid.appendChild(more);
        }
    }

    function handleUtf8Input() {
        const bytes = textToBytes(utf8Input.value);
        statusBanner.classList.remove("is-error");
        statusBanner.textContent = `Encoded ${bytes.length} UTF-8 byte(s) across all codecs.`;
        renderFromBytes(bytes, null);
    }

    function handleCodecEdit(codecKey) {
        const raw = outputs[codecKey]?.value ?? "";
        try {
            const bytes = decodeByCodec(raw, codecKey);
            const decoded = bytesToText(bytes);
            utf8Input.value = decoded;
            statusBanner.classList.remove("is-error");
            statusBanner.textContent = `Decoded ${codecKey.toUpperCase()} into ${bytes.length} valid UTF-8 byte(s).`;
            renderFromBytes(bytes, codecKey);
        } catch (err) {
            statusBanner.classList.add("is-error");
            statusBanner.textContent = `Decode error (${codecKey}): ${err.message}`;
        }
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_SAMPLES[btn.dataset.preset];
            if (!preset) return;
            utf8Input.value = preset.text;
            handleUtf8Input();
        });
    });

    utf8Input.addEventListener("input", handleUtf8Input);
    codecSelect?.addEventListener("change", () => renderFromBytes(textToBytes(utf8Input.value)));
    omitPaddingToggle?.addEventListener("change", () => renderFromBytes(textToBytes(utf8Input.value)));

    for (const key of Object.keys(outputs)) {
        outputs[key]?.addEventListener("input", () => handleCodecEdit(key));
    }

    utf8Input.value = PRESET_SAMPLES.rfc.text;
    handleUtf8Input();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
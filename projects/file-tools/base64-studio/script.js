const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

function bytesToBase64(bytes, urlSafe = false, omitPadding = false) {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]);
    }
    let out = btoa(binary);
    if (urlSafe) {
        out = out.replace(/\+/g, "-").replace(/\//g, "_");
    }
    if (omitPadding) {
        out = out.replace(/=+$/, "");
    }
    return out;
}

function base64ToBytes(input) {
    let clean = String(input || "").trim().replace(/\s+/g, "");
    if (!clean) return new Uint8Array(0);
    clean = clean.replace(/-/g, "+").replace(/_/g, "/");
    const mod = clean.length % 4;
    if (mod === 1) {
        throw new SyntaxError("Invalid Base64 length (cannot be 4n + 1).");
    }
    if (mod > 0) {
        clean += "=".repeat(4 - mod);
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
        throw new SyntaxError("Input contains invalid Base64 characters.");
    }
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return "0 B";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function init() {
    const modeBtns = document.querySelectorAll(".mode-tabs .chip[data-mode]");
    const urlSafeToggle = document.getElementById("url-safe-toggle");
    const omitPadToggle = document.getElementById("omit-pad-toggle");
    const swapBtn = document.getElementById("swap-btn");
    const statusBanner = document.getElementById("status-banner");

    const textWorkspace = document.getElementById("text-workspace");
    const plainInput = document.getElementById("plain-input");
    const b64Input = document.getElementById("b64-input");
    const plainBytesBadge = document.getElementById("plain-bytes-badge");
    const b64BytesBadge = document.getElementById("b64-bytes-badge");
    const copyPlainBtn = document.getElementById("copy-plain-btn");
    const copyB64Btn = document.getElementById("copy-b64-btn");

    const fileWorkspace = document.getElementById("file-workspace");
    const dropZone = document.getElementById("drop-zone");
    const fileInput = document.getElementById("file-input");
    const fileInfoBadge = document.getElementById("file-info-badge");
    const dataurlOutput = document.getElementById("dataurl-output");
    const copyDataurlBtn = document.getElementById("copy-dataurl-btn");
    const downloadDataurlBtn = document.getElementById("download-dataurl-btn");
    const filePreviewWrap = document.getElementById("file-preview-wrap");
    const fileImagePreview = document.getElementById("file-image-preview");

    if (!plainInput || !b64Input || !statusBanner || !textWorkspace || !fileWorkspace) {
        return;
    }

    let activeMode = "text";
    let lastFileName = "decoded-file";

    function setStatus(message, isError = false) {
        statusBanner.textContent = message;
        statusBanner.classList.toggle("is-error", isError);
    }

    function updateBadges(byteCount, encodedLen) {
        if (plainBytesBadge) plainBytesBadge.textContent = formatBytes(byteCount);
        if (b64BytesBadge) {
            const overhead = byteCount > 0 ? ((encodedLen - byteCount) / byteCount) * 100 : 0;
            b64BytesBadge.textContent = `${encodedLen} chars (${overhead >= 0 ? "+" : ""}${overhead.toFixed(0)}%)`;
        }
    }

    function encodeFromPlain() {
        const bytes = textEncoder.encode(plainInput.value);
        const encoded = bytesToBase64(
            bytes,
            Boolean(urlSafeToggle?.checked),
            Boolean(omitPadToggle?.checked)
        );
        b64Input.value = encoded;
        updateBadges(bytes.length, encoded.length);
        setStatus(`Encoded ${bytes.length} UTF-8 byte(s) into ${encoded.length} Base64 character(s).`);
    }

    function decodeFromB64() {
        try {
            const bytes = base64ToBytes(b64Input.value);
            const decoded = textDecoder.decode(bytes);
            plainInput.value = decoded;
            updateBadges(bytes.length, b64Input.value.trim().length);
            setStatus(`Decoded ${bytes.length} valid UTF-8 byte(s).`);
        } catch (err) {
            setStatus(`Decode error: ${err.message}`, true);
        }
    }

    function setMode(mode) {
        activeMode = mode === "file" ? "file" : "text";
        modeBtns.forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.mode === activeMode);
        });
        textWorkspace.hidden = activeMode !== "text";
        fileWorkspace.hidden = activeMode !== "file";
        setStatus(
            activeMode === "text"
                ? "Text mode — type UTF-8 text or paste Base64."
                : "File mode — drop a file or paste a Data URL."
        );
    }

    function handleFile(file) {
        if (!file) return;
        lastFileName = file.name || "decoded-file";
        const reader = new FileReader();
        reader.onload = () => {
            const result = String(reader.result || "");
            dataurlOutput.value = result;
            fileInfoBadge.textContent = `${file.name} • ${formatBytes(file.size)}`;
            copyDataurlBtn.disabled = false;
            downloadDataurlBtn.disabled = false;
            if (file.type.startsWith("image/")) {
                fileImagePreview.src = result;
                filePreviewWrap.hidden = false;
            } else {
                filePreviewWrap.hidden = true;
            }
            setStatus(`Converted "${file.name}" to a Base64 Data URL locally.`);
        };
        reader.onerror = () => setStatus("Failed to read the selected file.", true);
        reader.readAsDataURL(file);
    }

    function syncDataUrlPreview() {
        const val = dataurlOutput.value.trim();
        const hasVal = val.startsWith("data:") && val.includes(",");
        copyDataurlBtn.disabled = !hasVal;
        downloadDataurlBtn.disabled = !hasVal;
        if (hasVal && val.startsWith("data:image/")) {
            fileImagePreview.src = val;
            filePreviewWrap.hidden = false;
        } else {
            filePreviewWrap.hidden = true;
        }
    }

    async function copyText(text, btn, defaultLabel) {
        try {
            await navigator.clipboard.writeText(text);
            btn.textContent = "Copied!";
            setTimeout(() => {
                btn.textContent = defaultLabel;
            }, 1200);
        } catch {
            btn.textContent = "Select & Copy";
        }
    }

    modeBtns.forEach((btn) => {
        btn.addEventListener("click", () => setMode(btn.dataset.mode));
    });

    plainInput.addEventListener("input", encodeFromPlain);
    b64Input.addEventListener("input", decodeFromB64);
    urlSafeToggle?.addEventListener("change", encodeFromPlain);
    omitPadToggle?.addEventListener("change", encodeFromPlain);

    swapBtn?.addEventListener("click", () => {
        if (activeMode === "text") {
            plainInput.value = "";
            b64Input.value = "";
            updateBadges(0, 0);
        } else {
            dataurlOutput.value = "";
            fileInput.value = "";
            fileInfoBadge.textContent = "No file loaded";
            filePreviewWrap.hidden = true;
            copyDataurlBtn.disabled = true;
            downloadDataurlBtn.disabled = true;
        }
        setStatus("Cleared.");
    });

    copyPlainBtn?.addEventListener("click", () => copyText(plainInput.value, copyPlainBtn, "Copy"));
    copyB64Btn?.addEventListener("click", () => copyText(b64Input.value, copyB64Btn, "Copy Base64"));
    copyDataurlBtn?.addEventListener("click", () =>
        copyText(dataurlOutput.value, copyDataurlBtn, "Copy Data URL")
    );

    dropZone?.addEventListener("click", () => fileInput?.click());
    dropZone?.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInput?.click();
        }
    });
    fileInput?.addEventListener("change", () => {
        const file = fileInput.files?.[0];
        if (file) handleFile(file);
    });
    dropZone?.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("is-dragover");
    });
    dropZone?.addEventListener("dragleave", () => dropZone.classList.remove("is-dragover"));
    dropZone?.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("is-dragover");
        const file = e.dataTransfer?.files?.[0];
        if (file) handleFile(file);
    });

    dataurlOutput?.addEventListener("input", syncDataUrlPreview);

    downloadDataurlBtn?.addEventListener("click", () => {
        const raw = dataurlOutput.value.trim();
        const match = /^data:([^;,]+)?(?:;base64)?,(.*)$/s.exec(raw);
        if (!match) {
            setStatus("Invalid Data URL format.", true);
            return;
        }
        try {
            const mime = match[1] || "application/octet-stream";
            const bytes = base64ToBytes(match[2]);
            const blob = new Blob([bytes], { type: mime });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = lastFileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (err) {
            setStatus(`Failed to decode Data URL: ${err.message}`, true);
        }
    });

    encodeFromPlain();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
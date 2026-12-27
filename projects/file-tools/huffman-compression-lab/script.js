import {
    PRESET_SAMPLES,
    analyzeHuffmanCompression,
    decodeWithCodebook,
    formatDisplaySymbol,
} from "./huffmanEngine.js";

function init() {
    const sourceInput = document.getElementById("source-input");
    const canonicalToggle = document.getElementById("canonical-toggle");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const statEntropy = document.getElementById("stat-entropy");
    const statAvgLen = document.getElementById("stat-avg-len");
    const statBits = document.getElementById("stat-bits");
    const statSavings = document.getElementById("stat-savings");
    const verifyBanner = document.getElementById("verify-banner");
    const codebookWrap = document.getElementById("codebook-table-wrap");
    const bitstringOutput = document.getElementById("bitstring-output");
    const decodedOutput = document.getElementById("decoded-output");
    const decodeStatus = document.getElementById("decode-status");

    if (!sourceInput || !codebookWrap || !bitstringOutput || !decodedOutput) return;

    let activeCodebook = new Map();

    function renderAnalysis() {
        const text = sourceInput.value;
        const useCanonical = Boolean(canonicalToggle?.checked);
        const report = analyzeHuffmanCompression(text, { canonical: useCanonical });
        activeCodebook = report.codebook;

        if (statEntropy) statEntropy.textContent = `${report.entropy.toFixed(3)} b/sym`;
        if (statAvgLen) statAvgLen.textContent = `${report.avgCodeLength.toFixed(3)} b/sym`;
        if (statBits) statBits.textContent = `${report.compressedBits} / ${report.originalBits} b`;
        if (statSavings) statSavings.textContent = `${report.savingsPercent.toFixed(1)}%`;

        bitstringOutput.value = report.encodedBits;
        decodedOutput.value = report.decodedText;

        if (verifyBanner) {
            verifyBanner.classList.toggle("is-error", !report.lossless);
            verifyBanner.textContent =
                report.totalChars === 0
                    ? "Enter text above to build a Huffman tree and codebook."
                    : report.lossless
                        ? `Lossless round-trip verified (${report.uniqueSymbols} unique symbol(s), ratio ${report.compressionRatio.toFixed(2)}× vs. 8-bit ASCII).`
                        : "Round-trip mismatch detected.";
        }

        if (decodeStatus) {
            decodeStatus.classList.remove("is-error");
            decodeStatus.textContent =
                report.totalChars > 0
                    ? "Decoded bitstring matches original input character-for-character."
                    : "Awaiting input.";
        }

        codebookWrap.replaceChildren();
        if (report.uniqueSymbols === 0) return;

        const table = document.createElement("table");
        const thead = document.createElement("thead");
        const headTr = document.createElement("tr");
        for (const h of ["Symbol", "Count", "Prob", "Histogram", "Code", "Bits"]) {
            const th = document.createElement("th");
            th.textContent = h;
            headTr.appendChild(th);
        }
        thead.appendChild(headTr);
        table.appendChild(thead);

        const maxCount = Math.max(...report.frequencies.values());
        const rows = [...report.frequencies.entries()].sort((a, b) => {
            if (b[1] !== a[1]) return b[1] - a[1];
            return a[0].charCodeAt(0) - b[0].charCodeAt(0);
        });

        const tbody = document.createElement("tbody");
        for (const [sym, count] of rows) {
            const code = report.codebook.get(sym) || "";
            const prob = count / report.totalChars;

            const tr = document.createElement("tr");
            const sTd = document.createElement("td");
            sTd.textContent = formatDisplaySymbol(sym);

            const cTd = document.createElement("td");
            cTd.textContent = String(count);

            const pTd = document.createElement("td");
            pTd.textContent = `${(prob * 100).toFixed(1)}%`;

            const hTd = document.createElement("td");
            const track = document.createElement("span");
            track.className = "freq-bar-track";
            const fill = document.createElement("span");
            fill.className = "freq-bar-fill";
            fill.style.width = `${Math.max(4, (count / maxCount) * 100).toFixed(0)}%`;
            fill.style.display = "block";
            track.appendChild(fill);
            hTd.appendChild(track);

            const codeTd = document.createElement("td");
            codeTd.textContent = code;

            const lenTd = document.createElement("td");
            lenTd.textContent = String(code.length);

            tr.append(sTd, cTd, pTd, hTd, codeTd, lenTd);
            tbody.appendChild(tr);
        }

        table.appendChild(tbody);
        codebookWrap.appendChild(table);
    }

    function decodeEditedBitstring() {
        if (!decodeStatus) return;
        try {
            const decoded = decodeWithCodebook(bitstringOutput.value.trim(), activeCodebook);
            decodedOutput.value = decoded;
            decodeStatus.classList.remove("is-error");
            decodeStatus.textContent = `Decoded ${bitstringOutput.value.trim().length} bit(s) into ${decoded.length} character(s).`;
        } catch (err) {
            decodeStatus.classList.add("is-error");
            decodeStatus.textContent = err.message;
        }
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_SAMPLES[btn.dataset.preset];
            if (!preset) return;
            sourceInput.value = preset.text;
            renderAnalysis();
        });
    });

    sourceInput.addEventListener("input", renderAnalysis);
    canonicalToggle?.addEventListener("change", renderAnalysis);
    bitstringOutput.addEventListener("input", decodeEditedBitstring);

    sourceInput.value = PRESET_SAMPLES.english.text;
    renderAnalysis();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
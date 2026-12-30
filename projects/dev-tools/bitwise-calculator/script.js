import {
    PRESET_EXAMPLES,
    parseIntegerInput,
    formatBases,
    toggleBitAt,
    evaluateBitwiseOperation,
} from "./bitwiseEngine.js";

function init() {
    const widthSelect = document.getElementById("width-select");
    const signedToggle = document.getElementById("signed-toggle");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const statusBanner = document.getElementById("status-banner");
    const inputA = document.getElementById("input-a");
    const inputB = document.getElementById("input-b");
    const metaA = document.getElementById("meta-a");
    const metaB = document.getElementById("meta-b");
    const bitsA = document.getElementById("bits-a");
    const bitsB = document.getElementById("bits-b");
    const opBtns = document.querySelectorAll("#op-buttons .chip[data-op]");
    const shiftInput = document.getElementById("shift-input");
    const exprLabel = document.getElementById("expr-label");
    const popcountBadge = document.getElementById("popcount-badge");
    const bitsResult = document.getElementById("bits-result");
    const resDec = document.getElementById("res-dec");
    const resHex = document.getElementById("res-hex");
    const resOct = document.getElementById("res-oct");
    const resBin = document.getElementById("res-bin");

    if (!widthSelect || !inputA || !inputB || !bitsA || !bitsB || !bitsResult) {
        return;
    }

    let width = Number(widthSelect.value) || 8;
    let signed = Boolean(signedToggle?.checked);
    let activeOp = "AND";
    let valA = parseIntegerInput(inputA.value, width);
    let valB = parseIntegerInput(inputB.value, width);

    function renderRegister(container, unsignedVal, interactive, onToggle) {
        container.replaceChildren();
        const bin = unsignedVal.toString(2).padStart(width, "0");
        for (let i = 0; i < width; i += 1) {
            const bitIndex = width - 1 - i;
            const isOn = bin[i] === "1";
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `bit-btn${isOn ? " is-on" : ""}${interactive ? "" : " is-readonly"}`;
            btn.disabled = !interactive;
            btn.setAttribute("aria-label", `Bit ${bitIndex}: ${isOn ? 1 : 0}`);

            const valSpan = document.createElement("span");
            valSpan.textContent = isOn ? "1" : "0";
            const idxSpan = document.createElement("span");
            idxSpan.className = "bit-idx";
            idxSpan.textContent = String(bitIndex);
            btn.append(valSpan, idxSpan);

            if (interactive && onToggle) {
                btn.addEventListener("click", () => onToggle(bitIndex));
            }
            container.appendChild(btn);
        }
    }

    function render(syncInputs = false) {
        const shift = Number(shiftInput?.value ?? 1);
        const fmtA = formatBases(valA, width, signed);
        const fmtB = formatBases(valB, width, signed);
        const evalRes = evaluateBitwiseOperation(activeOp, valA, valB, width, shift);
        const fmtRes = formatBases(evalRes.result, width, signed);

        if (syncInputs) {
            inputA.value = fmtA.hex;
            inputB.value = fmtB.hex;
        }

        if (metaA) metaA.textContent = `${fmtA.hex} (${fmtA.dec})`;
        if (metaB) metaB.textContent = `${fmtB.hex} (${fmtB.dec})`;
        if (exprLabel) exprLabel.textContent = evalRes.expression;
        if (popcountBadge) popcountBadge.textContent = `Popcount: ${fmtRes.popcount}`;
        if (resDec) resDec.textContent = fmtRes.dec;
        if (resHex) resHex.textContent = fmtRes.hex;
        if (resOct) resOct.textContent = fmtRes.oct;
        if (resBin) resBin.textContent = fmtRes.binGrouped;

        opBtns.forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.op === activeOp);
        });

        renderRegister(bitsA, fmtA.unsigned, true, (bitIdx) => {
            valA = toggleBitAt(valA, bitIdx, width);
            inputA.value = formatBases(valA, width, signed).bin;
            render(false);
        });

        renderRegister(bitsB, fmtB.unsigned, true, (bitIdx) => {
            valB = toggleBitAt(valB, bitIdx, width);
            inputB.value = formatBases(valB, width, signed).bin;
            render(false);
        });

        renderRegister(bitsResult, fmtRes.unsigned, false, null);
    }

    function handleTextParse(which) {
        try {
            if (which === "a") {
                valA = parseIntegerInput(inputA.value, width);
            } else {
                valB = parseIntegerInput(inputB.value, width);
            }
            statusBanner.classList.remove("is-error");
            statusBanner.textContent = "Updated register values.";
            render(false);
        } catch (err) {
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
        }
    }

    inputA.addEventListener("input", () => handleTextParse("a"));
    inputB.addEventListener("input", () => handleTextParse("b"));

    widthSelect.addEventListener("change", () => {
        width = Number(widthSelect.value) || 8;
        valA = parseIntegerInput(inputA.value, width);
        valB = parseIntegerInput(inputB.value, width);
        render(false);
    });

    signedToggle?.addEventListener("change", () => {
        signed = Boolean(signedToggle.checked);
        render(false);
    });

    shiftInput?.addEventListener("input", () => render(false));

    opBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            activeOp = btn.dataset.op || "AND";
            render(false);
        });
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_EXAMPLES[btn.dataset.preset];
            if (!preset) return;
            width = preset.width;
            signed = preset.signed;
            activeOp = preset.op;
            widthSelect.value = String(width);
            if (signedToggle) signedToggle.checked = signed;
            if (shiftInput) shiftInput.value = String(preset.shift);
            inputA.value = preset.a;
            inputB.value = preset.b;
            valA = parseIntegerInput(preset.a, width);
            valB = parseIntegerInput(preset.b, width);
            render(false);
        });
    });

    render(false);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
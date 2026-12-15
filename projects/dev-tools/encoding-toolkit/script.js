const formatSelect = document.getElementById("formatSelect");
const encodeModeBtn = document.getElementById("encodeModeBtn");
const decodeModeBtn = document.getElementById("decodeModeBtn");
const swapBtn = document.getElementById("swapBtn");

const inputText = document.getElementById("inputText");
const outputText = document.getElementById("outputText");
const inputCount = document.getElementById("inputCount");
const outputCount = document.getElementById("outputCount");
const errorMessage = document.getElementById("errorMessage");

const copyBtn = document.getElementById("copyBtn");
const exportBtn = document.getElementById("exportBtn");
const clearBtn = document.getElementById("clearBtn");
const addPipelineStepBtn = document.getElementById("addPipelineStepBtn");
const pipelineStepsEl = document.getElementById("pipelineSteps");
const pipelineErrorEl = document.getElementById("pipelineError");
const pipelineOutputEl = document.getElementById("pipelineOutput");
const copyPipelineBtn = document.getElementById("copyPipelineBtn");

// Maps each format to its {encode, decode} pair from logic.js.
const CONVERTERS = {
  base64: { encode: encodeBase64, decode: decodeBase64 },
  base64url: { encode: encodeBase64URL, decode: decodeBase64URL },
  url: { encode: encodeURLText, decode: decodeURLText },
  html: { encode: encodeHTML, decode: decodeHTML },
  unicode: { encode: encodeUnicode, decode: decodeUnicode },
  hex: { encode: encodeHex, decode: decodeHex },
  binary: { encode: encodeBinary, decode: decodeBinary },
  jwt: {
    encode: () => {
      throw new Error("JWT Inspector is read-only (switch to Decode mode).");
    },
    decode: input => decodeJWT(input).formatted,
  },
};

let pipelineSteps = [
  { format: "url", mode: "encode" },
  { format: "base64url", mode: "encode" },
];

let mode = "encode";
let debounceTimer = null;

function setMode(newMode) {
  mode = newMode;

  encodeModeBtn.classList.toggle("active", mode === "encode");
  encodeModeBtn.setAttribute("aria-checked", String(mode === "encode"));

  decodeModeBtn.classList.toggle("active", mode === "decode");
  decodeModeBtn.setAttribute("aria-checked", String(mode === "decode"));

  convert();
}

function convert() {
  const format = formatSelect.value;
  const converter = CONVERTERS[format];
  const raw = inputText.value;

  const inChars = Array.from(raw).length;
  inputCount.textContent = `${inChars} char${inChars !== 1 ? "s" : ""}`;

  if (raw === "") {
    outputText.value = "";
    outputCount.textContent = "0 chars";
    hideError();
    return;
  }

  try {
    const fn = mode === "encode" ? converter.encode : converter.decode;
    const result = fn(raw);

    outputText.value = result;
    const outChars = Array.from(result).length;
    outputCount.textContent = `${outChars} char${outChars !== 1 ? "s" : ""}`;
    hideError();
  } catch (err) {
    outputText.value = "";
    outputCount.textContent = "0 chars";
    showError(err.message);
  }
  renderPipeline();
}

function renderPipeline() {
  if (!pipelineStepsEl || !pipelineOutputEl || !pipelineErrorEl) return;

  const raw = inputText.value;
  const result =
    raw === ""
      ? { output: "", error: null, steps: [] }
      : runPipeline(raw, pipelineSteps);

  pipelineStepsEl.innerHTML = "";
  pipelineSteps.forEach((step, idx) => {
    const row = document.createElement("div");
    row.className = "pipeline-step";

    const badge = document.createElement("span");
    badge.className = "pipeline-step-badge";
    badge.textContent = `#${idx + 1}`;

    const formatSel = document.createElement("select");
    formatSel.setAttribute("aria-label", `Step ${idx + 1} format`);
    ["base64", "base64url", "url", "html", "unicode", "hex", "binary"].forEach(
      fmt => {
        const opt = document.createElement("option");
        opt.value = fmt;
        opt.textContent = fmt;
        if (step.format === fmt) opt.selected = true;
        formatSel.appendChild(opt);
      }
    );
    formatSel.addEventListener("change", e => {
      pipelineSteps[idx].format = e.target.value;
      renderPipeline();
    });

    const modeSel = document.createElement("select");
    modeSel.setAttribute("aria-label", `Step ${idx + 1} mode`);
    ["encode", "decode"].forEach(m => {
      const opt = document.createElement("option");
      opt.value = m;
      opt.textContent = m;
      if (step.mode === m) opt.selected = true;
      modeSel.appendChild(opt);
    });
    modeSel.addEventListener("change", e => {
      pipelineSteps[idx].mode = e.target.value;
      renderPipeline();
    });

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "icon-btn";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", () => {
      pipelineSteps.splice(idx, 1);
      renderPipeline();
    });

    const preview = document.createElement("div");
    preview.className = "pipeline-step-preview";
    const stepResult = result.steps[idx];
    if (stepResult) {
      preview.textContent = stepResult.error
        ? `Error: ${stepResult.error}`
        : `-> ${stepResult.output}`;
    }

    row.appendChild(badge);
    row.appendChild(formatSel);
    row.appendChild(modeSel);
    row.appendChild(removeBtn);
    row.appendChild(preview);
    pipelineStepsEl.appendChild(row);
  });

  if (result.error) {
    pipelineErrorEl.textContent = result.error;
    pipelineErrorEl.hidden = false;
    pipelineOutputEl.value = "";
  } else {
    pipelineErrorEl.hidden = true;
    pipelineOutputEl.value = result.output ?? "";
  }
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function hideError() {
  errorMessage.hidden = true;
}

// Debounce only large inputs; anything typing-speed sized converts instantly.
function handleInput() {
  if (inputText.value.length > 5000) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(convert, 150);
  } else {
    convert();
  }
}

function swapInputOutput() {
  const currentOutput = outputText.value;

  if (errorMessage.hidden === false) return; // don't swap in a broken conversion

  inputText.value = currentOutput;
  setMode(mode === "encode" ? "decode" : "encode");
}

function copyOutput() {
  if (!outputText.value) return;

  navigator.clipboard.writeText(outputText.value).then(() => {
    copyBtn.textContent = "Copied!";
    copyBtn.classList.add("copied");

    setTimeout(() => {
      copyBtn.textContent = "Copy Output";
      copyBtn.classList.remove("copied");
    }, 1200);
  });
}

function exportOutput() {
  if (!outputText.value) return;

  const format = formatSelect.value;
  const blob = new Blob([outputText.value], {
    type: "text/plain;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = `${format}-${mode}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}

function clearFields() {
  inputText.value = "";
  outputText.value = "";
  inputCount.textContent = "0 chars";
  outputCount.textContent = "0 chars";
  hideError();
  inputText.focus();
}

formatSelect.addEventListener("change", () => {
  if (formatSelect.value === "jwt" && mode !== "decode") {
    setMode("decode");
    return;
  }
  convert();
});
encodeModeBtn.addEventListener("click", () => setMode("encode"));
decodeModeBtn.addEventListener("click", () => setMode("decode"));
swapBtn.addEventListener("click", swapInputOutput);

inputText.addEventListener("input", handleInput);

copyBtn.addEventListener("click", copyOutput);
exportBtn.addEventListener("click", exportOutput);
clearBtn.addEventListener("click", clearFields);

if (addPipelineStepBtn) {
  addPipelineStepBtn.addEventListener("click", () => {
    pipelineSteps.push({ format: "base64", mode: "encode" });
    renderPipeline();
  });
}

if (copyPipelineBtn && pipelineOutputEl) {
  copyPipelineBtn.addEventListener("click", () => {
    if (!pipelineOutputEl.value) return;
    navigator.clipboard.writeText(pipelineOutputEl.value);
  });
}

renderPipeline();

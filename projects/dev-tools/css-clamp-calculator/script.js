const presetSelect = document.getElementById("presetSelect");
const propertyInput = document.getElementById("propertyInput");
const unitSelect = document.getElementById("unitSelect");
const minViewport = document.getElementById("minViewport");
const maxViewport = document.getElementById("maxViewport");
const minValue = document.getElementById("minValue");
const maxValue = document.getElementById("maxValue");
const copyCssBtn = document.getElementById("copyCssBtn");
const swapUnitBtn = document.getElementById("swapUnitBtn");
const clampOutput = document.getElementById("clampOutput");
const cssOutput = document.getElementById("cssOutput");
const explanation = document.getElementById("explanation");
const message = document.getElementById("message");
const previewBox = document.getElementById("previewBox");
const previewMeta = document.getElementById("previewMeta");
const viewportScrubber = document.getElementById("viewportScrubber");
const scrubberReadout = document.getElementById("scrubberReadout");
const curveSvg = document.getElementById("curveSvg");
const scalePrefix = document.getElementById("scalePrefix");
const scaleMinBase = document.getElementById("scaleMinBase");
const scaleMaxBase = document.getElementById("scaleMaxBase");
const scaleMinRatio = document.getElementById("scaleMinRatio");
const scaleMaxRatio = document.getElementById("scaleMaxRatio");
const scaleList = document.getElementById("scaleList");
const scaleCssOutput = document.getElementById("scaleCssOutput");
const copyScaleBtn = document.getElementById("copyScaleBtn");

let currentResult = null;
let currentScaleCss = "";

function setMessage(text, type = "info") {
  message.textContent = text;
  message.dataset.type = type;
}

function readInput() {
  return {
    property: propertyInput.value.trim() || "font-size",
    unit: unitSelect.value,
    minViewport: minViewport.value,
    maxViewport: maxViewport.value,
    minValue: minValue.value,
    maxValue: maxValue.value,
  };
}

function updatePreview(result) {
  previewBox.style.removeProperty("font-size");
  previewBox.style.removeProperty("padding");
  previewBox.style.removeProperty("gap");
  previewBox.style.removeProperty("max-width");
  // Defensive: only set allowed properties (validate again even though
  // ClampCalculator already sanitizes the property)
  const isAllowed =
    typeof window !== "undefined" &&
    window.CradleSanitizeCss &&
    window.CradleSanitizeCss.isAllowedCssProperty
      ? window.CradleSanitizeCss.isAllowedCssProperty(result.property)
      : /^[a-z][a-z0-9-]*$/.test(result.property);
  if (isAllowed) {
    previewBox.style.setProperty(result.property, result.clamp);
  }

  if (result.property === "max-width") {
    previewBox.style.width = "100%";
    previewBox.style.marginInline = "auto";
  }

  previewMeta.textContent = `${result.property} scales from ${result.min} at ${result.minViewport}px to ${result.max} at ${result.maxViewport}px.`;
}

function render() {
  try {
    const result = ClampCalculator.generateClamp(readInput());
    currentResult = result;
    clampOutput.textContent = result.clamp;
    cssOutput.textContent = result.cssRule;
    explanation.textContent = result.explanation;
    updatePreview(result);
    renderCurve(result);
    renderFluidScale();
    setMessage("Clamp formula updated.", "success");
  } catch (error) {
    currentResult = null;
    setMessage(error.message, "error");
  }
}

function renderCurve(result) {
  if (!curveSvg || !viewportScrubber || !scrubberReadout || !result) return;
  const chartMinVp = Math.max(160, Math.round(result.minViewport * 0.7));
  const chartMaxVp = Math.round(result.maxViewport * 1.25);
  viewportScrubber.min = String(chartMinVp);
  viewportScrubber.max = String(chartMaxVp);

  let activeVp = Number(viewportScrubber.value);
  if (activeVp < chartMinVp || activeVp > chartMaxVp) {
    activeVp = Math.round((result.minViewport + result.maxViewport) / 2);
    viewportScrubber.value = String(activeVp);
  }

  const evalAt = ClampCalculator.evaluateClampAtViewport(result, activeVp);
  const alt =
    result.unit === "rem"
      ? `${ClampCalculator.formatNumber(evalAt.px)}px`
      : `${ClampCalculator.formatNumber(evalAt.rem)}rem`;
  scrubberReadout.textContent = `At ${activeVp}px -> ${evalAt.formatted} (${alt})`;

  const w = 600;
  const h = 180;
  const padX = 44;
  const padY = 24;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const toX = vp =>
    padX + ((vp - chartMinVp) / (chartMaxVp - chartMinVp)) * plotW;
  const minV = result.minValue;
  const maxV = result.maxValue;
  const spanV = maxV - minV || 1;
  const toY = val => padY + plotH - ((val - minV) / spanV) * plotH;

  const x0 = toX(chartMinVp);
  const xMin = toX(result.minViewport);
  const xMax = toX(result.maxViewport);
  const xEnd = toX(chartMaxVp);
  const yMin = toY(minV);
  const yMax = toY(maxV);
  const xCur = toX(activeVp);
  const yCur = toY(evalAt.value);

  curveSvg.innerHTML = `
    <line x1="${padX}" y1="${padY}" x2="${padX}" y2="${
      h - padY
    }" stroke="#334155" stroke-width="1" />
    <line x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${
      h - padY
    }" stroke="#334155" stroke-width="1" />
    <line x1="${xMin}" y1="${padY}" x2="${xMin}" y2="${
      h - padY
    }" stroke="#1e293b" stroke-dasharray="4 4" />
    <line x1="${xMax}" y1="${padY}" x2="${xMax}" y2="${
      h - padY
    }" stroke="#1e293b" stroke-dasharray="4 4" />
    <polyline fill="none" stroke="#2dd4bf" stroke-width="3" points="${x0},${yMin} ${xMin},${yMin} ${xMax},${yMax} ${xEnd},${yMax}" />
    <line x1="${xCur}" y1="${padY}" x2="${xCur}" y2="${
      h - padY
    }" stroke="#f59e0b" stroke-width="1.5" stroke-dasharray="3 3" />
    <circle cx="${xCur}" cy="${yCur}" r="5.5" fill="#f59e0b" stroke="#020617" stroke-width="2" />
    <text x="${xMin}" y="${
      h - 6
    }" fill="#94a3b8" font-size="11" text-anchor="middle">${
      result.minViewport
    }px</text>
    <text x="${xMax}" y="${
      h - 6
    }" fill="#94a3b8" font-size="11" text-anchor="middle">${
      result.maxViewport
    }px</text>
    <text x="${padX - 6}" y="${
      yMin + 4
    }" fill="#94a3b8" font-size="11" text-anchor="end">${result.min}</text>
    <text x="${padX - 6}" y="${
      yMax + 4
    }" fill="#94a3b8" font-size="11" text-anchor="end">${result.max}</text>
  `;
}

function renderFluidScale() {
  if (!scaleList || !scaleCssOutput) return;
  try {
    const scale = ClampCalculator.generateFluidScale({
      prefix: scalePrefix ? scalePrefix.value : "text",
      unit: unitSelect.value,
      property: propertyInput.value.trim() || "font-size",
      minViewport: minViewport.value,
      maxViewport: maxViewport.value,
      minBase: scaleMinBase ? scaleMinBase.value : 1,
      maxBase: scaleMaxBase ? scaleMaxBase.value : 1.125,
      minRatio: scaleMinRatio ? scaleMinRatio.value : 1.2,
      maxRatio: scaleMaxRatio ? scaleMaxRatio.value : 1.25,
    });
    currentScaleCss = scale.cssBlock;
    scaleCssOutput.textContent = scale.cssBlock;
    scaleList.innerHTML = "";
    scale.tokens.forEach(token => {
      const row = document.createElement("div");
      row.className = "scale-item";
      const label = document.createElement("strong");
      label.textContent = token.variable;
      const formula = document.createElement("code");
      formula.textContent = token.clamp;
      row.appendChild(label);
      row.appendChild(formula);
      scaleList.appendChild(row);
    });
  } catch (error) {
    currentScaleCss = "";
    scaleCssOutput.textContent = error.message;
    scaleList.innerHTML = "";
  }
}

function applyPreset(preset) {
  propertyInput.value = preset.property;
  unitSelect.value = preset.unit;
  minViewport.value = preset.minViewport;
  maxViewport.value = preset.maxViewport;
  minValue.value = preset.minValue;
  maxValue.value = preset.maxValue;
  render();
}

function renderPresets() {
  presetSelect.innerHTML = ClampCalculator.PRESETS.map(
    preset => `<option value="${preset.id}">${preset.name}</option>`
  ).join("");

  presetSelect.addEventListener("change", () => {
    const preset = ClampCalculator.PRESETS.find(
      item => item.id === presetSelect.value
    );
    if (preset) applyPreset(preset);
  });
}

async function copyCss() {
  if (!currentResult) {
    render();
  }
  if (!currentResult) return;

  await navigator.clipboard.writeText(currentResult.cssRule);
  const original = copyCssBtn.textContent;
  copyCssBtn.textContent = "Copied";
  setTimeout(() => {
    copyCssBtn.textContent = original;
  }, 1200);
}

function convertUnit() {
  const fromUnit = unitSelect.value;
  const toUnit = fromUnit === "rem" ? "px" : "rem";

  try {
    minValue.value = ClampCalculator.formatNumber(
      ClampCalculator.convertValue(minValue.value, fromUnit, toUnit)
    );
    maxValue.value = ClampCalculator.formatNumber(
      ClampCalculator.convertValue(maxValue.value, fromUnit, toUnit)
    );
    unitSelect.value = toUnit;
    render();
  } catch (error) {
    setMessage(error.message, "error");
  }
}

[
  propertyInput,
  unitSelect,
  minViewport,
  maxViewport,
  minValue,
  maxValue,
].forEach(input => {
  input.addEventListener("input", render);
  input.addEventListener("change", render);
});

copyCssBtn.addEventListener("click", copyCss);
swapUnitBtn.addEventListener("click", convertUnit);

if (viewportScrubber) {
  viewportScrubber.addEventListener("input", () => {
    if (currentResult) renderCurve(currentResult);
  });
}

document.querySelectorAll(".vp-preset").forEach(btn => {
  btn.addEventListener("click", () => {
    if (viewportScrubber && currentResult) {
      viewportScrubber.value = btn.dataset.vp;
      renderCurve(currentResult);
    }
  });
});

[scalePrefix, scaleMinBase, scaleMaxBase, scaleMinRatio, scaleMaxRatio]
  .filter(Boolean)
  .forEach(el => {
    el.addEventListener("input", renderFluidScale);
    el.addEventListener("change", renderFluidScale);
  });

if (copyScaleBtn) {
  copyScaleBtn.addEventListener("click", async () => {
    if (!currentScaleCss) return;
    await navigator.clipboard.writeText(currentScaleCss);
    const original = copyScaleBtn.textContent;
    copyScaleBtn.textContent = "Copied";
    setTimeout(() => {
      copyScaleBtn.textContent = original;
    }, 1200);
  });
}

renderPresets();
applyPreset(ClampCalculator.PRESETS[0]);

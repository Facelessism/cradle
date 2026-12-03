(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ClampCalculator = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  // Attempt to load shared CSS sanitizer for property allowlist
  let sanitizeCssProperty = null;
  try {
    if (typeof window !== "undefined" && window.CradleSanitizeCss) {
      sanitizeCssProperty = window.CradleSanitizeCss.sanitizeCssProperty;
    } else {
      // Node.js: require shared utility
      sanitizeCssProperty =
        require("../../../src/components/ui/sanitizeCss.js").sanitizeCssProperty;
    }
  } catch (_) {
    // Fallback inline allowlist if shared module not available (e.g., isolated test)
    const ALLOWED = new Set([
      "font-size",
      "width",
      "height",
      "max-width",
      "min-width",
      "max-height",
      "min-height",
      "padding",
      "padding-top",
      "padding-right",
      "padding-bottom",
      "padding-left",
      "padding-block",
      "padding-inline",
      "padding-block-start",
      "padding-block-end",
      "padding-inline-start",
      "padding-inline-end",
      "margin",
      "margin-top",
      "margin-right",
      "margin-bottom",
      "margin-left",
      "margin-block",
      "margin-inline",
      "margin-block-start",
      "margin-block-end",
      "margin-inline-start",
      "margin-inline-end",
      "gap",
      "row-gap",
      "column-gap",
      "inset",
      "top",
      "right",
      "bottom",
      "left",
      "flex-basis",
      "line-height",
      "letter-spacing",
      "border-radius",
      "border-width",
      "grid-template-columns",
      "grid-template-rows",
    ]);
    sanitizeCssProperty = function (prop, fallback) {
      if (fallback === undefined) fallback = null;
      if (typeof prop !== "string") return fallback;
      const n = prop.trim().toLowerCase();
      if (!/^[a-z][a-z0-9-]*$/.test(n)) return fallback;
      if (!ALLOWED.has(n)) return fallback;
      return n;
    };
  }

  const PRESETS = [
    {
      id: "font-size",
      name: "Font Size",
      property: "font-size",
      minViewport: 320,
      maxViewport: 1280,
      minValue: 1,
      maxValue: 2.25,
      unit: "rem",
    },
    {
      id: "padding",
      name: "Section Padding",
      property: "padding-block",
      minViewport: 360,
      maxViewport: 1440,
      minValue: 1.5,
      maxValue: 6,
      unit: "rem",
    },
    {
      id: "gap",
      name: "Grid Gap",
      property: "gap",
      minViewport: 360,
      maxViewport: 1200,
      minValue: 0.75,
      maxValue: 2,
      unit: "rem",
    },
    {
      id: "container-width",
      name: "Container Width",
      property: "max-width",
      minViewport: 768,
      maxViewport: 1440,
      minValue: 42,
      maxValue: 72,
      unit: "rem",
    },
  ];

  function toNumber(value, name) {
    const number = Number(value);
    if (!Number.isFinite(number)) {
      throw new Error(`${name} must be a valid number.`);
    }
    return number;
  }

  function round(value, places = 4) {
    const factor = 10 ** places;
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function formatNumber(value) {
    const rounded = round(value);
    return Number.isInteger(rounded)
      ? String(rounded)
      : String(rounded).replace(/0+$/, "").replace(/\.$/, "");
  }

  function validateInput(input) {
    const minViewport = toNumber(input.minViewport, "Minimum viewport");
    const maxViewport = toNumber(input.maxViewport, "Maximum viewport");
    const minValue = toNumber(input.minValue, "Minimum value");
    const maxValue = toNumber(input.maxValue, "Maximum value");
    const unit = input.unit || "rem";
    const rawProperty = input.property || "font-size";

    if (minViewport <= 0 || maxViewport <= 0) {
      throw new Error("Viewport values must be greater than zero.");
    }

    if (maxViewport <= minViewport) {
      throw new Error(
        "Maximum viewport must be greater than minimum viewport."
      );
    }

    if (maxValue < minValue) {
      throw new Error(
        "Maximum value must be greater than or equal to minimum value."
      );
    }

    if (!["px", "rem"].includes(unit)) {
      throw new Error("Unit must be px or rem.");
    }

    const property = sanitizeCssProperty(rawProperty, null);
    if (property === null) {
      throw new Error(
        `Unsupported CSS property "${rawProperty}". Allowed properties are: font-size, width, height, max-width, min-width, max-height, min-height, padding, margin, gap, inset, etc.`
      );
    }

    return {
      minViewport,
      maxViewport,
      minValue,
      maxValue,
      unit,
      property,
    };
  }

  function calculatePreferredValue(input) {
    const values = validateInput(input);
    const base = values.unit === "rem" ? 16 : 1;
    const minVp = values.minViewport / base;
    const maxVp = values.maxViewport / base;
    const slope = ((values.maxValue - values.minValue) / (maxVp - minVp)) * 100;
    const intercept = values.minValue - (slope * minVp) / 100;

    return {
      ...values,
      slope: round(slope),
      intercept: round(intercept),
    };
  }

  function generateClamp(input) {
    const result = calculatePreferredValue(input);
    const min = `${formatNumber(result.minValue)}${result.unit}`;
    const max = `${formatNumber(result.maxValue)}${result.unit}`;
    const intercept = `${formatNumber(result.intercept)}${result.unit}`;
    const slope = `${formatNumber(result.slope)}vw`;
    const operator = result.intercept < 0 ? "-" : "+";
    const preferred =
      result.intercept < 0
        ? `calc(${slope} - ${formatNumber(Math.abs(result.intercept))}${
            result.unit
          })`
        : `calc(${intercept} ${operator} ${slope})`;

    return {
      ...result,
      min,
      max,
      preferred,
      clamp: `clamp(${min}, ${preferred}, ${max})`,
      cssRule: `${result.property}: clamp(${min}, ${preferred}, ${max});`,
      explanation: `The preferred value changes by ${formatNumber(
        result.slope
      )}${
        result.unit
      } for every 100px of viewport width, starting from an intercept of ${formatNumber(
        result.intercept
      )}${result.unit}.`,
    };
  }

  function pxToRem(px, baseFontSize = 16) {
    const pixels = toNumber(px, "Pixels");
    const base = toNumber(baseFontSize, "Base font size");
    if (base <= 0) {
      throw new Error("Base font size must be greater than zero.");
    }
    return round(pixels / base);
  }

  function remToPx(rem, baseFontSize = 16) {
    const remValue = toNumber(rem, "REM value");
    const base = toNumber(baseFontSize, "Base font size");
    if (base <= 0) {
      throw new Error("Base font size must be greater than zero.");
    }
    return round(remValue * base);
  }

  function convertValue(value, fromUnit, toUnit, baseFontSize = 16) {
    if (fromUnit === toUnit) return toNumber(value, "Value");
    if (fromUnit === "px" && toUnit === "rem")
      return pxToRem(value, baseFontSize);
    if (fromUnit === "rem" && toUnit === "px")
      return remToPx(value, baseFontSize);
    throw new Error("Unsupported unit conversion.");
  }

  const SCALE_RATIOS = {
    "minor-second": 1.067,
    "major-second": 1.125,
    "minor-third": 1.2,
    "major-third": 1.25,
    "perfect-fourth": 1.333,
    "augmented-fourth": 1.414,
    "perfect-fifth": 1.5,
    "golden-ratio": 1.618,
  };

  const DEFAULT_SCALE_STEPS = [
    { name: "xs", exponent: -1 },
    { name: "sm", exponent: -0.5 },
    { name: "base", exponent: 0 },
    { name: "lg", exponent: 1 },
    { name: "xl", exponent: 2 },
    { name: "2xl", exponent: 3 },
    { name: "3xl", exponent: 4 },
  ];

  function evaluateClampAtViewport(input, viewportPx) {
    const values = validateInput(input);
    const vp = toNumber(viewportPx, "Viewport width");
    if (vp <= 0) {
      throw new Error("Viewport width must be greater than zero.");
    }

    let computed;
    if (vp <= values.minViewport) {
      computed = values.minValue;
    } else if (vp >= values.maxViewport) {
      computed = values.maxValue;
    } else {
      const progress =
        (vp - values.minViewport) / (values.maxViewport - values.minViewport);
      computed =
        values.minValue + progress * (values.maxValue - values.minValue);
    }

    const rounded = round(computed);
    const px = values.unit === "rem" ? remToPx(rounded) : rounded;
    const rem = values.unit === "px" ? pxToRem(rounded) : rounded;

    return {
      viewport: vp,
      value: rounded,
      unit: values.unit,
      px,
      rem,
      formatted: `${formatNumber(rounded)}${values.unit}`,
    };
  }

  function generateFluidScale(options = {}) {
    const prefix = String(options.prefix || "text")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "");
    if (!prefix) {
      throw new Error("Token prefix must contain alphanumeric characters.");
    }

    const unit = options.unit || "rem";
    const property = options.property || "font-size";
    const minViewport = toNumber(
      options.minViewport ?? 320,
      "Minimum viewport"
    );
    const maxViewport = toNumber(
      options.maxViewport ?? 1280,
      "Maximum viewport"
    );
    const minBase = toNumber(options.minBase ?? 1, "Minimum base size");
    const maxBase = toNumber(options.maxBase ?? 1.125, "Maximum base size");
    const minRatio = toNumber(options.minRatio ?? 1.2, "Minimum scale ratio");
    const maxRatio = toNumber(options.maxRatio ?? 1.25, "Maximum scale ratio");

    if (minBase <= 0 || maxBase <= 0) {
      throw new Error("Base sizes must be greater than zero.");
    }
    if (minRatio <= 1 || maxRatio <= 1) {
      throw new Error("Scale ratios must be greater than 1.");
    }

    const steps =
      Array.isArray(options.steps) && options.steps.length
        ? options.steps
        : DEFAULT_SCALE_STEPS;

    const tokens = steps.map(step => {
      const exp = toNumber(step.exponent, "Step exponent");
      const rawMin = minBase * minRatio ** exp;
      const rawMax = maxBase * maxRatio ** exp;
      const stepMin = round(rawMin);
      const stepMax = round(Math.max(rawMin, rawMax));
      const result = generateClamp({
        property,
        unit,
        minViewport,
        maxViewport,
        minValue: stepMin,
        maxValue: stepMax,
      });

      return {
        name: step.name,
        variable: `--${prefix}-${step.name}`,
        min: result.min,
        max: result.max,
        clamp: result.clamp,
      };
    });

    const cssBlock = `:root {\n${tokens
      .map(t => `  ${t.variable}: ${t.clamp};`)
      .join("\n")}\n}`;

    return {
      prefix,
      unit,
      minViewport,
      maxViewport,
      tokens,
      cssBlock,
    };
  }

  return {
    PRESETS,
    SCALE_RATIOS,
    calculatePreferredValue,
    convertValue,
    evaluateClampAtViewport,
    formatNumber,
    generateClamp,
    generateFluidScale,
    pxToRem,
    remToPx,
    validateInput,
  };
});

const test = require("node:test");
const assert = require("node:assert/strict");
const ClampCalculator = require("../projects/dev-tools/css-clamp-calculator/clampCalculator.js");

test("generateClamp creates a valid rem clamp formula", () => {
  const result = ClampCalculator.generateClamp({
    property: "font-size",
    unit: "rem",
    minViewport: 320,
    maxViewport: 1280,
    minValue: 1,
    maxValue: 2.25,
  });

  assert.equal(
    result.clamp,
    "clamp(1rem, calc(0.5833rem + 2.0833vw), 2.25rem)"
  );
  assert.equal(
    result.cssRule,
    "font-size: clamp(1rem, calc(0.5833rem + 2.0833vw), 2.25rem);"
  );
});

test("calculatePreferredValue returns slope and intercept", () => {
  const result = ClampCalculator.calculatePreferredValue({
    minViewport: 400,
    maxViewport: 1000,
    minValue: 16,
    maxValue: 28,
    unit: "px",
  });

  assert.equal(result.slope, 2);
  assert.equal(result.intercept, 8);
});

test("generateClamp handles negative intercepts", () => {
  const result = ClampCalculator.generateClamp({
    property: "width",
    unit: "px",
    minViewport: 320,
    maxViewport: 640,
    minValue: 100,
    maxValue: 500,
  });

  assert.match(result.clamp, /calc\(125vw - 300px\)/);
});

test("pxToRem and remToPx convert using base font size", () => {
  assert.equal(ClampCalculator.pxToRem(24), 1.5);
  assert.equal(ClampCalculator.remToPx(1.5), 24);
  assert.equal(ClampCalculator.pxToRem(20, 10), 2);
});

test("convertValue converts between px and rem", () => {
  assert.equal(ClampCalculator.convertValue(32, "px", "rem"), 2);
  assert.equal(ClampCalculator.convertValue(2, "rem", "px"), 32);
  assert.equal(ClampCalculator.convertValue(2, "rem", "rem"), 2);
});

test("validateInput rejects invalid viewport ranges", () => {
  assert.throws(() => {
    ClampCalculator.generateClamp({
      minViewport: 900,
      maxViewport: 600,
      minValue: 1,
      maxValue: 2,
      unit: "rem",
    });
  }, /Maximum viewport/);
});

test("validateInput rejects max value smaller than min value", () => {
  assert.throws(() => {
    ClampCalculator.generateClamp({
      minViewport: 320,
      maxViewport: 960,
      minValue: 3,
      maxValue: 2,
      unit: "rem",
    });
  }, /Maximum value/);
});

test("validateInput rejects unsupported units", () => {
  assert.throws(() => {
    ClampCalculator.generateClamp({
      minViewport: 320,
      maxViewport: 960,
      minValue: 1,
      maxValue: 2,
      unit: "%",
    });
  }, /Unit/);
});

test("formatNumber removes unnecessary trailing zeros", () => {
  assert.equal(ClampCalculator.formatNumber(1.5), "1.5");
  assert.equal(ClampCalculator.formatNumber(2), "2");
});

test("evaluateClampAtViewport clamps below min, interpolates in range, and clamps above max", () => {
  const input = {
    property: "font-size",
    unit: "px",
    minViewport: 400,
    maxViewport: 1000,
    minValue: 16,
    maxValue: 28,
  };

  assert.equal(ClampCalculator.evaluateClampAtViewport(input, 320).value, 16);
  assert.equal(ClampCalculator.evaluateClampAtViewport(input, 700).value, 22);
  assert.equal(ClampCalculator.evaluateClampAtViewport(input, 1440).value, 28);
});

test("generateFluidScale produces a :root CSS custom property block with all steps", () => {
  const scale = ClampCalculator.generateFluidScale({
    prefix: "text",
    unit: "rem",
    minViewport: 320,
    maxViewport: 1280,
    minBase: 1,
    maxBase: 1.125,
    minRatio: 1.2,
    maxRatio: 1.25,
  });

  assert.equal(scale.tokens.length, 7);
  assert.equal(scale.tokens[2].variable, "--text-base");
  assert.match(scale.cssBlock, /^:root \{/);
  assert.match(scale.cssBlock, /--text-3xl: clamp\(/);
});

test("generateFluidScale validates prefix and ratios", () => {
  assert.throws(() => {
    ClampCalculator.generateFluidScale({ prefix: "!!!" });
  }, /Token prefix/);

  assert.throws(() => {
    ClampCalculator.generateFluidScale({ minRatio: 0.9 });
  }, /Scale ratios/);
});

for (const [unit, minValue, maxValue, intercept] of [
  ["px", 16, 32, "10.6667px"],
  ["rem", 1, 2, "0.6667rem"],
]) {
  test(`explanation uses correct units in ${unit} mode`, () => {
    const { explanation } = ClampCalculator.generateClamp({
      unit,
      minViewport: 320,
      maxViewport: 1280,
      minValue,
      maxValue,
    });

    assert.ok(explanation.includes("changes by 1.6667px for every 100px"));
    assert.ok(explanation.includes(`intercept of ${intercept}`));
  });
}

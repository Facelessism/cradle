"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Engine = require("../projects/misc/urban-microclimate-sim/engine.js");

test("createGrid builds a valid grid filled with requested tile", () => {
  const grid = Engine.createGrid(4, "tree");
  assert.equal(grid.length, 4);
  assert.equal(grid[0].length, 4);
  assert.equal(grid[3][3], "tree");
});

test("cooling tiles lower temperature and AQI compared to traffic lanes", () => {
  const treeMetrics = Engine.computeMetrics(Engine.createGrid(6, "tree"));
  const roadMetrics = Engine.computeMetrics(Engine.createGrid(6, "traffic"));

  assert.ok(treeMetrics.estimatedTempC < roadMetrics.estimatedTempC);
  assert.ok(treeMetrics.estimatedAqi < roadMetrics.estimatedAqi);
  assert.ok(treeMetrics.totalCarbonKg > roadMetrics.totalCarbonKg);
});

test("diffusion handles grid edges without NaN values", () => {
  const grid = Engine.createGrid(4, "empty");
  grid[0][0] = "traffic";
  grid[3][3] = "water";

  const metrics = Engine.computeMetrics(grid);
  assert.ok(Number.isFinite(metrics.tempField[0][0]));
  assert.ok(Number.isFinite(metrics.tempField[3][3]));
  assert.ok(metrics.tempField[0][1] > metrics.tempField[2][2]);
  assert.ok(metrics.tempField[3][2] < metrics.tempField[1][1]);
});

test("presets generate distinct layouts with valid dimensions", () => {
  const heat = Engine.buildPreset("heat-island", 12);
  const eco = Engine.buildPreset("eco-district", 12);
  const solar = Engine.buildPreset("solar-first", 12);

  assert.equal(heat.length, 12);
  assert.equal(eco.length, 12);
  assert.equal(solar.length, 12);

  const heatMetrics = Engine.computeMetrics(heat);
  const ecoMetrics = Engine.computeMetrics(eco);
  assert.ok(heatMetrics.estimatedTempC > ecoMetrics.estimatedTempC);
});

test("canAffordChange enforces budget mode when enabled", () => {
  assert.equal(Engine.canAffordChange(100, "empty", "solar", 150, true), false);
  assert.equal(Engine.canAffordChange(100, "empty", "solar", 250, true), true);
  assert.equal(Engine.canAffordChange(100, "empty", "solar", 50, false), true);
});

test("validateSavedState rejects invalid schemas and unknown tile IDs", () => {
  assert.equal(Engine.validateSavedState(null, 4).valid, false);
  assert.equal(
    Engine.validateSavedState({ version: 99, grid: [] }, 4).valid,
    false
  );

  const badGrid = Engine.createGrid(4, "empty");
  badGrid[1][1] = "lava";
  assert.equal(
    Engine.validateSavedState(
      { version: Engine.SCHEMA_VERSION, grid: badGrid },
      4
    ).valid,
    false
  );

  const goodGrid = Engine.createGrid(4, "tree");
  const ok = Engine.validateSavedState(
    {
      version: Engine.SCHEMA_VERSION,
      grid: goodGrid,
      budgetEnabled: true,
      budget: 500,
      viewMode: "thermal",
    },
    4
  );
  assert.equal(ok.valid, true);
  assert.equal(ok.state.viewMode, "thermal");
  assert.equal(ok.state.budget, 500);
});

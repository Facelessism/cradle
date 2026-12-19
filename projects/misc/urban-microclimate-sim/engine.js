(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.UrbanMicroclimateEngine = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const GRID_SIZE = 12;
  const BASE_TEMP_C = 32.0;
  const BASE_AQI = 72;
  const DEFAULT_BUDGET = 1200;
  const SCHEMA_VERSION = 1;

  const TILE_TYPES = {
    empty: {
      id: "empty",
      label: "Open Lot",
      short: "Lot",
      color: "#d6d3cb",
      darkColor: "#333942",
      tempDelta: 0.15,
      aqiDelta: 0.2,
      carbonKg: 0,
      cost: 0,
      description: "Exposed bare ground / undeveloped plot.",
    },
    tree: {
      id: "tree",
      label: "Tree Canopy",
      short: "Tree",
      color: "#2e7d4f",
      darkColor: "#2f8f5b",
      tempDelta: -1.6,
      aqiDelta: -2.4,
      carbonKg: 48,
      cost: 60,
      description: "Dense shade trees that cool air and absorb particulates.",
    },
    corridor: {
      id: "corridor",
      label: "Green Corridor",
      short: "Park",
      color: "#57a773",
      darkColor: "#48a06a",
      tempDelta: -1.1,
      aqiDelta: -1.7,
      carbonKg: 32,
      cost: 45,
      description: "Bioswales and native vegetation linking cool zones.",
    },
    solar: {
      id: "solar",
      label: "Solar Roof",
      short: "Solar",
      color: "#2563eb",
      darkColor: "#3b82f6",
      tempDelta: -0.45,
      aqiDelta: -1.2,
      carbonKg: 110,
      cost: 120,
      description: "Rooftop PV arrays offsetting grid emissions.",
    },
    water: {
      id: "water",
      label: "Water Body",
      short: "Water",
      color: "#0ea5e9",
      darkColor: "#38bdf8",
      tempDelta: -1.9,
      aqiDelta: -0.9,
      carbonKg: 12,
      cost: 90,
      description: "Evaporative cooling pond reducing local heat stress.",
    },
    residential: {
      id: "residential",
      label: "Residential Block",
      short: "Home",
      color: "#c08457",
      darkColor: "#b4784d",
      tempDelta: 0.85,
      aqiDelta: 1.4,
      carbonKg: -45,
      cost: 50,
      description: "Standard concrete housing with moderate waste heat.",
    },
    traffic: {
      id: "traffic",
      label: "Traffic Lane",
      short: "Road",
      color: "#525866",
      darkColor: "#4b5563",
      tempDelta: 1.75,
      aqiDelta: 3.6,
      carbonKg: -130,
      cost: 30,
      description: "High-asphalt road generating heat and tailpipe emissions.",
    },
  };

  const VALID_TILE_IDS = Object.keys(TILE_TYPES);

  function isValidTileId(id) {
    return (
      typeof id === "string" &&
      Object.prototype.hasOwnProperty.call(TILE_TYPES, id)
    );
  }

  function createGrid(size = GRID_SIZE, fillTile = "empty") {
    const safeTile = isValidTileId(fillTile) ? fillTile : "empty";
    return Array.from({ length: size }, () =>
      Array.from({ length: size }, () => safeTile)
    );
  }

  function buildPreset(name, size = GRID_SIZE) {
    const grid = createGrid(size, "empty");

    if (name === "heat-island") {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (r === Math.floor(size / 2) || c === Math.floor(size / 2)) {
            grid[r][c] = "traffic";
          } else if ((r + c) % 3 === 0) {
            grid[r][c] = "traffic";
          } else {
            grid[r][c] = "residential";
          }
        }
      }
      grid[1][1] = "tree";
      grid[size - 2][size - 2] = "tree";
      return grid;
    }

    if (name === "eco-district") {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (r >= 4 && r <= 7 && c >= 4 && c <= 7) {
            grid[r][c] = r === 5 || r === 6 ? "water" : "corridor";
          } else if (r === 0 || r === size - 1 || c === 0 || c === size - 1) {
            grid[r][c] = (r + c) % 2 === 0 ? "tree" : "corridor";
          } else if ((r + c) % 3 === 0) {
            grid[r][c] = "solar";
          } else if (r === 2 && c > 1 && c < size - 2) {
            grid[r][c] = "tree";
          } else {
            grid[r][c] = "residential";
          }
        }
      }
      grid[size - 2][Math.floor(size / 2)] = "traffic";
      return grid;
    }

    if (name === "solar-first") {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (c === Math.floor(size / 2)) {
            grid[r][c] = "corridor";
          } else if (r % 2 === 0) {
            grid[r][c] = "solar";
          } else if (c % 3 === 0) {
            grid[r][c] = "tree";
          } else {
            grid[r][c] = "residential";
          }
        }
      }
      grid[5][2] = "water";
      grid[5][size - 3] = "water";
      return grid;
    }

    return grid;
  }

  function computeMetrics(grid) {
    const rows = grid.length;
    const cols = rows > 0 ? grid[0].length : 0;
    const tempField = Array.from({ length: rows }, () => Array(cols).fill(0));
    const aqiField = Array.from({ length: rows }, () => Array(cols).fill(0));

    let totalCost = 0;
    let totalCarbonKg = 0;
    let countSum = 0;
    let tempSum = 0;
    let aqiSum = 0;

    // 4-neighbor orthogonal diffusion weights (self = 0.6, neighbors share 0.4)
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tileId = isValidTileId(grid[r][c]) ? grid[r][c] : "empty";
        const tile = TILE_TYPES[tileId];
        totalCost += tile.cost;
        totalCarbonKg += tile.carbonKg;

        let neighborTemp = 0;
        let neighborAqi = 0;
        let neighbors = 0;

        for (let i = 0; i < dirs.length; i++) {
          const nr = r + dirs[i][0];
          const nc = c + dirs[i][1];
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
            const nId = isValidTileId(grid[nr][nc]) ? grid[nr][nc] : "empty";
            const nTile = TILE_TYPES[nId];
            neighborTemp += nTile.tempDelta;
            neighborAqi += nTile.aqiDelta;
            neighbors += 1;
          }
        }

        const localTemp =
          tile.tempDelta * 0.6 +
          (neighbors > 0 ? (neighborTemp / neighbors) * 0.4 : 0);
        const localAqi =
          tile.aqiDelta * 0.6 +
          (neighbors > 0 ? (neighborAqi / neighbors) * 0.4 : 0);

        tempField[r][c] = Number(localTemp.toFixed(3));
        aqiField[r][c] = Number(localAqi.toFixed(3));

        tempSum += localTemp;
        aqiSum += localAqi;
        countSum += 1;
      }
    }

    const avgTempDelta = countSum > 0 ? tempSum / countSum : 0;
    const avgAqiDelta = countSum > 0 ? aqiSum / countSum : 0;
    const estimatedTempC = BASE_TEMP_C + avgTempDelta;
    const estimatedAqi = Math.max(
      15,
      Math.min(300, Math.round(BASE_AQI + avgAqiDelta * 12))
    );

    return {
      tempField,
      aqiField,
      avgTempDelta: Number(avgTempDelta.toFixed(2)),
      estimatedTempC: Number(estimatedTempC.toFixed(1)),
      estimatedAqi,
      aqiCategory: getAqiCategory(estimatedAqi),
      totalCarbonKg: Math.round(totalCarbonKg),
      totalCost,
    };
  }

  function getAqiCategory(aqi) {
    if (aqi <= 50) return "Good";
    if (aqi <= 100) return "Moderate";
    if (aqi <= 150) return "Sensitive";
    if (aqi <= 200) return "Unhealthy";
    return "Very Unhealthy";
  }

  function canAffordChange(
    currentCost,
    oldTileId,
    newTileId,
    budget,
    budgetEnabled
  ) {
    if (!budgetEnabled) return true;
    const oldCost = isValidTileId(oldTileId) ? TILE_TYPES[oldTileId].cost : 0;
    const newCost = isValidTileId(newTileId) ? TILE_TYPES[newTileId].cost : 0;
    return currentCost - oldCost + newCost <= budget;
  }

  function validateSavedState(raw, expectedSize = GRID_SIZE) {
    if (!raw || typeof raw !== "object")
      return { valid: false, reason: "Not an object" };
    if (raw.version !== SCHEMA_VERSION) {
      return { valid: false, reason: "Unsupported schema version" };
    }
    if (!Array.isArray(raw.grid) || raw.grid.length !== expectedSize) {
      return { valid: false, reason: "Invalid grid row count" };
    }
    for (let r = 0; r < expectedSize; r++) {
      if (!Array.isArray(raw.grid[r]) || raw.grid[r].length !== expectedSize) {
        return { valid: false, reason: "Invalid grid column count" };
      }
      for (let c = 0; c < expectedSize; c++) {
        if (!isValidTileId(raw.grid[r][c])) {
          return { valid: false, reason: "Unknown tile ID at " + r + "," + c };
        }
      }
    }
    const budgetEnabled = Boolean(raw.budgetEnabled);
    const budget =
      typeof raw.budget === "number" &&
      Number.isFinite(raw.budget) &&
      raw.budget >= 0
        ? Math.round(raw.budget)
        : DEFAULT_BUDGET;

    return {
      valid: true,
      state: {
        version: SCHEMA_VERSION,
        grid: raw.grid.map(row => row.slice()),
        budgetEnabled,
        budget,
        viewMode:
          raw.viewMode === "thermal" || raw.viewMode === "aqi"
            ? raw.viewMode
            : "tiles",
      },
    };
  }

  return {
    GRID_SIZE,
    BASE_TEMP_C,
    BASE_AQI,
    DEFAULT_BUDGET,
    SCHEMA_VERSION,
    TILE_TYPES,
    VALID_TILE_IDS,
    isValidTileId,
    createGrid,
    buildPreset,
    computeMetrics,
    getAqiCategory,
    canAffordChange,
    validateSavedState,
  };
});

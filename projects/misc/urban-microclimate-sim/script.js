(function () {
  "use strict";

  const Engine = window.UrbanMicroclimateEngine;
  const STORAGE_KEY = "urban-microclimate-sim:v1:layout";

  const storage =
    window.CradleStorage && typeof window.CradleStorage.get === "function"
      ? window.CradleStorage
      : null;

  const escapeHtml =
    window.CradleEscape && typeof window.CradleEscape.escapeHtml === "function"
      ? window.CradleEscape.escapeHtml
      : function fallbackEscape(str) {
          return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
        };

  const state = {
    grid: Engine.buildPreset("eco-district"),
    selectedTile: "tree",
    viewMode: "tiles",
    budgetEnabled: false,
    budget: Engine.DEFAULT_BUDGET,
    isPainting: false,
    hoverCell: null,
  };

  const canvas = document.getElementById("sim-canvas");
  const ctx = canvas.getContext("2d");
  const paletteEl = document.getElementById("tile-palette");
  const metricTempEl = document.getElementById("metric-temp");
  const metricTempDeltaEl = document.getElementById("metric-temp-delta");
  const metricAqiEl = document.getElementById("metric-aqi");
  const metricAqiCatEl = document.getElementById("metric-aqi-cat");
  const metricCarbonEl = document.getElementById("metric-carbon");
  const metricCostEl = document.getElementById("metric-cost");
  const metricBudgetStatusEl = document.getElementById("metric-budget-status");
  const statusEl = document.getElementById("status-message");
  const inspectorEl = document.getElementById("cell-inspector");
  const budgetToggleEl = document.getElementById("budget-toggle");
  const budgetLimitEl = document.getElementById("budget-limit");

  function setStatus(message) {
    statusEl.textContent = message;
  }

  function isDarkTheme() {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark") return true;
    if (attr === "light") return false;
    return (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    );
  }

  function renderPalette() {
    const items = Engine.VALID_TILE_IDS.map(id => {
      const tile = Engine.TILE_TYPES[id];
      const activeClass = state.selectedTile === id ? " active" : "";
      const pressed = state.selectedTile === id ? "true" : "false";
      const safeLabel = escapeHtml(tile.label);
      const safeDesc = escapeHtml(tile.description);
      const safeColor = escapeHtml(isDarkTheme() ? tile.darkColor : tile.color);
      return (
        '<button type="button" class="palette-btn' +
        activeClass +
        '" data-tile="' +
        escapeHtml(id) +
        '" aria-pressed="' +
        pressed +
        '" title="' +
        safeDesc +
        '">' +
        '<span class="palette-left">' +
        '<span class="swatch" style="background:' +
        safeColor +
        '"></span>' +
        "<span>" +
        safeLabel +
        "</span>" +
        "</span>" +
        '<span class="palette-cost">' +
        tile.cost +
        " pts</span>" +
        "</button>"
      );
    }).join("");

    paletteEl.innerHTML = items;
  }

  function getThermalColor(delta) {
    // Range approx -2.0 (cool green/blue) to +2.0 (hot orange/red)
    const normalized = Math.max(0, Math.min(1, (delta + 2) / 4));
    const r = Math.round(35 + normalized * 210);
    const g = Math.round(165 - Math.abs(normalized - 0.5) * 90);
    const b = Math.round(215 - normalized * 185);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function getAqiColor(delta) {
    const normalized = Math.max(0, Math.min(1, (delta + 2.5) / 6));
    const r = Math.round(42 + normalized * 195);
    const g = Math.round(180 - normalized * 130);
    const b = Math.round(95 - normalized * 55);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function drawGrid(metrics) {
    const size = Engine.GRID_SIZE;
    const cellSize = canvas.width / size;
    const dark = isDarkTheme();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const tileId = state.grid[r][c];
        const tile = Engine.TILE_TYPES[tileId] || Engine.TILE_TYPES.empty;
        const x = c * cellSize;
        const y = r * cellSize;

        if (state.viewMode === "thermal") {
          ctx.fillStyle = getThermalColor(metrics.tempField[r][c]);
        } else if (state.viewMode === "aqi") {
          ctx.fillStyle = getAqiColor(metrics.aqiField[r][c]);
        } else {
          ctx.fillStyle = dark ? tile.darkColor : tile.color;
        }

        ctx.fillRect(x, y, cellSize, cellSize);

        ctx.strokeStyle = dark
          ? "rgba(255, 255, 255, 0.14)"
          : "rgba(0, 0, 0, 0.12)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, cellSize, cellSize);

        ctx.fillStyle =
          state.viewMode === "tiles" && tileId === "empty" && !dark
            ? "#2d3733"
            : "#ffffff";
        ctx.font = "600 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const label =
          state.viewMode === "thermal"
            ? (metrics.tempField[r][c] >= 0 ? "+" : "") +
              metrics.tempField[r][c].toFixed(1)
            : state.viewMode === "aqi"
              ? (metrics.aqiField[r][c] >= 0 ? "+" : "") +
                metrics.aqiField[r][c].toFixed(1)
              : tile.short;
        ctx.fillText(label, x + cellSize / 2, y + cellSize / 2);
      }
    }

    if (state.hoverCell) {
      const { r, c } = state.hoverCell;
      ctx.strokeStyle = dark ? "#ffffff" : "#111827";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(
        c * cellSize + 1,
        r * cellSize + 1,
        cellSize - 2,
        cellSize - 2
      );
    }
  }

  function updateHud(metrics) {
    const sign = metrics.avgTempDelta >= 0 ? "+" : "";
    metricTempEl.textContent = metrics.estimatedTempC.toFixed(1) + " °C";
    metricTempDeltaEl.textContent =
      sign + metrics.avgTempDelta.toFixed(2) + " °C delta vs baseline";
    metricAqiEl.textContent = String(metrics.estimatedAqi);
    metricAqiCatEl.textContent = metrics.aqiCategory;
    metricCarbonEl.textContent =
      (metrics.totalCarbonKg >= 0 ? "+" : "") +
      metrics.totalCarbonKg.toLocaleString() +
      " kg";
    metricCostEl.textContent = metrics.totalCost + " pts";

    if (state.budgetEnabled) {
      const remaining = state.budget - metrics.totalCost;
      metricBudgetStatusEl.textContent =
        remaining >= 0
          ? remaining + " pts remaining (of " + state.budget + ")"
          : Math.abs(remaining) + " pts over budget";
    } else {
      metricBudgetStatusEl.textContent = "Unlimited mode";
    }
  }

  function render() {
    const metrics = Engine.computeMetrics(state.grid);
    drawGrid(metrics);
    updateHud(metrics);
  }

  function getCellFromPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    const cellSize = canvas.width / Engine.GRID_SIZE;
    const c = Math.floor(x / cellSize);
    const r = Math.floor(y / cellSize);

    if (r < 0 || r >= Engine.GRID_SIZE || c < 0 || c >= Engine.GRID_SIZE) {
      return null;
    }
    return { r, c };
  }

  function paintCell(r, c) {
    const currentTile = state.grid[r][c];
    const nextTile = state.selectedTile;
    if (currentTile === nextTile) return;

    const metrics = Engine.computeMetrics(state.grid);
    if (
      !Engine.canAffordChange(
        metrics.totalCost,
        currentTile,
        nextTile,
        state.budget,
        state.budgetEnabled
      )
    ) {
      setStatus(
        "Budget limit reached (" +
          state.budget +
          " pts). Raise limit or clear tiles."
      );
      return;
    }

    state.grid[r][c] = nextTile;
    render();
  }

  function updateInspector(cell) {
    if (!cell) {
      inspectorEl.textContent =
        "Move over any grid cell to inspect local values.";
      return;
    }
    const metrics = Engine.computeMetrics(state.grid);
    const tile = Engine.TILE_TYPES[state.grid[cell.r][cell.c]];
    const tDelta = metrics.tempField[cell.r][cell.c];
    const aDelta = metrics.aqiField[cell.r][cell.c];
    inspectorEl.textContent =
      "Row " +
      (cell.r + 1) +
      ", Col " +
      (cell.c + 1) +
      " — " +
      tile.label +
      " | Local Temp Δ: " +
      (tDelta >= 0 ? "+" : "") +
      tDelta.toFixed(2) +
      " °C | Local AQI Δ: " +
      (aDelta >= 0 ? "+" : "") +
      aDelta.toFixed(2);
  }

  function saveLayout() {
    if (!storage) {
      setStatus("CradleStorage unavailable in this context.");
      return;
    }
    const payload = {
      version: Engine.SCHEMA_VERSION,
      grid: state.grid,
      budgetEnabled: state.budgetEnabled,
      budget: state.budget,
      viewMode: state.viewMode,
    };
    storage.set(STORAGE_KEY, payload);
    setStatus("Saved layout locally via CradleStorage.");
  }

  function loadLayout() {
    if (!storage) {
      setStatus("CradleStorage unavailable in this context.");
      return;
    }
    const raw = storage.get(STORAGE_KEY);
    if (!raw) {
      setStatus("No saved layout found.");
      return;
    }
    const result = Engine.validateSavedState(raw, Engine.GRID_SIZE);
    if (!result.valid) {
      setStatus("Saved layout invalid (" + result.reason + "). Ignored.");
      return;
    }
    state.grid = result.state.grid;
    state.budgetEnabled = result.state.budgetEnabled;
    state.budget = result.state.budget;
    state.viewMode = result.state.viewMode;
    budgetToggleEl.checked = state.budgetEnabled;
    budgetLimitEl.value = String(state.budget);
    syncViewButtons();
    render();
    setStatus("Loaded saved layout.");
  }

  function clearSavedLayout() {
    if (!storage) {
      setStatus("CradleStorage unavailable in this context.");
      return;
    }
    if (typeof storage.remove === "function") {
      storage.remove(STORAGE_KEY);
    } else {
      storage.set(STORAGE_KEY, null);
    }
    setStatus("Cleared saved layout from CradleStorage.");
  }

  function syncViewButtons() {
    document.querySelectorAll(".view-btn").forEach(btn => {
      const active = btn.dataset.view === state.viewMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  // Event bindings
  paletteEl.addEventListener("click", event => {
    const btn = event.target.closest(".palette-btn");
    if (!btn) return;
    const tileId = btn.dataset.tile;
    if (!Engine.isValidTileId(tileId)) return;
    state.selectedTile = tileId;
    renderPalette();
  });

  document.querySelectorAll(".view-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.viewMode = btn.dataset.view;
      syncViewButtons();
      render();
    });
  });

  document.querySelectorAll(".preset-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      state.grid = Engine.buildPreset(btn.dataset.preset, Engine.GRID_SIZE);
      render();
      setStatus("Loaded preset: " + btn.textContent.trim() + ".");
    });
  });

  budgetToggleEl.addEventListener("change", () => {
    state.budgetEnabled = budgetToggleEl.checked;
    render();
  });

  budgetLimitEl.addEventListener("change", () => {
    const parsed = Number(budgetLimitEl.value);
    state.budget =
      Number.isFinite(parsed) && parsed >= 0
        ? Math.round(parsed)
        : Engine.DEFAULT_BUDGET;
    budgetLimitEl.value = String(state.budget);
    render();
  });

  document.getElementById("btn-save").addEventListener("click", saveLayout);
  document.getElementById("btn-load").addEventListener("click", loadLayout);
  document.getElementById("btn-reset").addEventListener("click", () => {
    state.grid = Engine.createGrid(Engine.GRID_SIZE, "empty");
    render();
    setStatus("Grid reset to open lots.");
  });
  document
    .getElementById("btn-clear-storage")
    .addEventListener("click", clearSavedLayout);

  canvas.addEventListener("pointerdown", event => {
    state.isPainting = true;
    const cell = getCellFromPointer(event);
    if (cell) {
      paintCell(cell.r, cell.c);
      updateInspector(cell);
    }
  });

  canvas.addEventListener("pointermove", event => {
    const cell = getCellFromPointer(event);
    state.hoverCell = cell;
    if (state.isPainting && cell) {
      paintCell(cell.r, cell.c);
    } else {
      render();
    }
    updateInspector(cell);
  });

  function stopPainting() {
    state.isPainting = false;
  }

  window.addEventListener("pointerup", stopPainting);
  canvas.addEventListener("pointerleave", () => {
    state.hoverCell = null;
    updateInspector(null);
    render();
  });

  renderPalette();
  syncViewButtons();
  render();
})();

import {
    UNIT_CATEGORIES,
    listCategories,
    convertUnit,
    convertToAll,
    formatConvertedValue,
} from "./conversions.js";

function init() {
    const categoryTabs = document.getElementById("category-tabs");
    const inputValue = document.getElementById("input-value");
    const outputValue = document.getElementById("output-value");
    const fromSelect = document.getElementById("from-select");
    const toSelect = document.getElementById("to-select");
    const swapBtn = document.getElementById("swap-btn");
    const precisionRange = document.getElementById("precision-range");
    const precisionVal = document.getElementById("precision-val");
    const copyBtn = document.getElementById("copy-btn");
    const statusBanner = document.getElementById("status-banner");
    const tableHeading = document.getElementById("table-heading");
    const baseBadge = document.getElementById("base-badge");
    const allUnitsGrid = document.getElementById("all-units-grid");

    if (!categoryTabs || !inputValue || !outputValue || !fromSelect || !toSelect || !allUnitsGrid) {
        return;
    }

    let activeCategoryId = "length";

    function renderTabs() {
        categoryTabs.replaceChildren();
        for (const cat of listCategories()) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `chip${cat.id === activeCategoryId ? " is-active" : ""}`;
            btn.textContent = cat.label;
            btn.setAttribute("role", "tab");
            btn.setAttribute("aria-selected", String(cat.id === activeCategoryId));
            btn.addEventListener("click", () => selectCategory(cat.id));
            categoryTabs.appendChild(btn);
        }
    }

    function populateUnitSelects(category) {
        fromSelect.replaceChildren();
        toSelect.replaceChildren();
        for (const [id, meta] of Object.entries(category.units)) {
            const optFrom = document.createElement("option");
            optFrom.value = id;
            optFrom.textContent = `${meta.label} (${meta.symbol})`;
            fromSelect.appendChild(optFrom);

            const optTo = document.createElement("option");
            optTo.value = id;
            optTo.textContent = `${meta.label} (${meta.symbol})`;
            toSelect.appendChild(optTo);
        }
        fromSelect.value = category.defaultFrom;
        toSelect.value = category.defaultTo;
    }

    function renderConversion() {
        const category = UNIT_CATEGORIES[activeCategoryId];
        const decimals = Number(precisionRange?.value ?? 4);
        if (precisionVal) precisionVal.textContent = String(decimals);
        if (tableHeading) tableHeading.textContent = `All ${category.label} Equivalents`;

        const raw = inputValue.value.trim();
        if (raw === "") {
            outputValue.value = "";
            allUnitsGrid.replaceChildren();
            statusBanner.classList.remove("is-error");
            statusBanner.textContent = "Enter a number to convert.";
            return;
        }

        try {
            const num = Number(raw);
            const fromId = fromSelect.value;
            const toId = toSelect.value;
            const converted = convertUnit(num, fromId, toId, activeCategoryId);
            const formatted = formatConvertedValue(converted, decimals);
            outputValue.value = formatted;

            const fromMeta = category.units[fromId];
            const toMeta = category.units[toId];
            if (baseBadge) baseBadge.textContent = `${raw} ${fromMeta.symbol}`;
            statusBanner.classList.remove("is-error");
            statusBanner.textContent = `${raw} ${fromMeta.symbol} = ${formatted} ${toMeta.symbol}`;

            const rows = convertToAll(num, fromId, activeCategoryId);
            allUnitsGrid.replaceChildren();
            for (const row of rows) {
                const tile = document.createElement("div");
                tile.className = `unit-tile${row.id === toId ? " is-selected" : ""}`;
                const label = document.createElement("span");
                label.textContent = `${row.label} (${row.symbol})`;
                const val = document.createElement("strong");
                val.textContent = `${formatConvertedValue(row.value, decimals)} ${row.symbol}`;
                tile.append(label, val);
                allUnitsGrid.appendChild(tile);
            }
        } catch (err) {
            outputValue.value = "";
            allUnitsGrid.replaceChildren();
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
        }
    }

    function selectCategory(categoryId) {
        activeCategoryId = categoryId;
        const category = UNIT_CATEGORIES[categoryId];
        renderTabs();
        populateUnitSelects(category);
        inputValue.value = String(category.defaultValue);
        renderConversion();
    }

    inputValue.addEventListener("input", renderConversion);
    fromSelect.addEventListener("change", renderConversion);
    toSelect.addEventListener("change", renderConversion);
    precisionRange?.addEventListener("input", renderConversion);

    swapBtn?.addEventListener("click", () => {
        const prevFrom = fromSelect.value;
        fromSelect.value = toSelect.value;
        toSelect.value = prevFrom;
        renderConversion();
    });

    copyBtn?.addEventListener("click", async () => {
        const category = UNIT_CATEGORIES[activeCategoryId];
        const toMeta = category.units[toSelect.value];
        const text = outputValue.value ? `${outputValue.value} ${toMeta.symbol}` : "";
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            copyBtn.textContent = "Copied!";
            setTimeout(() => {
                copyBtn.textContent = "Copy Result";
            }, 1200);
        } catch {
            copyBtn.textContent = "Select & Copy";
        }
    });

    selectCategory(activeCategoryId);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
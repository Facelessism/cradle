const PRESETS = Object.freeze({
    navbar: {
        mode: "flex",
        itemCount: 4,
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        padding: 16,
    },
    centered: {
        mode: "flex",
        itemCount: 1,
        flexDirection: "row",
        flexWrap: "nowrap",
        justifyContent: "center",
        alignItems: "center",
        gap: 12,
        padding: 24,
    },
    cards: {
        mode: "grid",
        itemCount: 6,
        gridCols: "repeat(auto-fit, minmax(140px, 1fr))",
        gridRows: "auto",
        gridJustifyItems: "stretch",
        gridAlignItems: "stretch",
        gap: 14,
        padding: 16,
    },
    sidebar: {
        mode: "grid",
        itemCount: 4,
        gridCols: "200px minmax(0, 1fr)",
        gridRows: "auto 1fr",
        gridJustifyItems: "stretch",
        gridAlignItems: "stretch",
        gap: 12,
        padding: 16,
    },
});

function init() {
    const modeBtns = document.querySelectorAll(".chip[data-mode]");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const flexControls = document.getElementById("flex-controls");
    const gridControls = document.getElementById("grid-controls");
    const removeItemBtn = document.getElementById("remove-item-btn");
    const addItemBtn = document.getElementById("add-item-btn");
    const itemCountBadge = document.getElementById("item-count-badge");
    const modeBadge = document.getElementById("mode-badge");
    const previewContainer = document.getElementById("preview-container");
    const cssOutput = document.getElementById("css-output");
    const copyCssBtn = document.getElementById("copy-css-btn");

    const flexDirection = document.getElementById("flex-direction");
    const flexWrap = document.getElementById("flex-wrap");
    const justifyContent = document.getElementById("justify-content");
    const alignItems = document.getElementById("align-items");

    const gridCols = document.getElementById("grid-cols");
    const gridRows = document.getElementById("grid-rows");
    const gridJustifyItems = document.getElementById("grid-justify-items");
    const gridAlignItems = document.getElementById("grid-align-items");

    const gapRange = document.getElementById("gap-range");
    const gapVal = document.getElementById("gap-val");
    const padRange = document.getElementById("pad-range");
    const padVal = document.getElementById("pad-val");

    if (!previewContainer || !cssOutput || !flexControls || !gridControls) return;

    let mode = "flex";
    let itemCount = 5;

    function render() {
        const gap = Number(gapRange?.value ?? 12);
        const pad = Number(padRange?.value ?? 16);

        if (gapVal) gapVal.textContent = `${gap}px`;
        if (padVal) padVal.textContent = `${pad}px`;
        if (itemCountBadge) {
            itemCountBadge.textContent = `${itemCount} item${itemCount === 1 ? "" : "s"}`;
        }
        if (modeBadge) {
            modeBadge.textContent = `display: ${mode}`;
        }

        modeBtns.forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.mode === mode);
        });
        flexControls.hidden = mode !== "flex";
        gridControls.hidden = mode !== "grid";

        previewContainer.replaceChildren();
        for (let i = 1; i <= itemCount; i += 1) {
            const box = document.createElement("div");
            box.className = "preview-item";
            box.textContent = `Item ${i}`;
            previewContainer.appendChild(box);
        }

        previewContainer.removeAttribute("style");
        previewContainer.style.display = mode;
        previewContainer.style.gap = `${gap}px`;
        previewContainer.style.padding = `${pad}px`;

        let cssLines = [`.container {`, `  display: ${mode};`];

        if (mode === "flex") {
            const dir = flexDirection?.value || "row";
            const wrap = flexWrap?.value || "wrap";
            const justify = justifyContent?.value || "flex-start";
            const align = alignItems?.value || "stretch";

            previewContainer.style.flexDirection = dir;
            previewContainer.style.flexWrap = wrap;
            previewContainer.style.justifyContent = justify;
            previewContainer.style.alignItems = align;

            cssLines.push(
                `  flex-direction: ${dir};`,
                `  flex-wrap: ${wrap};`,
                `  justify-content: ${justify};`,
                `  align-items: ${align};`
            );
        } else {
            const cols = (gridCols?.value || "repeat(3, minmax(0, 1fr))").trim();
            const rows = (gridRows?.value || "auto").trim();
            const jItems = gridJustifyItems?.value || "stretch";
            const aItems = gridAlignItems?.value || "stretch";

            previewContainer.style.gridTemplateColumns = cols;
            previewContainer.style.gridTemplateRows = rows;
            previewContainer.style.justifyItems = jItems;
            previewContainer.style.alignItems = aItems;

            cssLines.push(
                `  grid-template-columns: ${cols};`,
                `  grid-template-rows: ${rows};`,
                `  justify-items: ${jItems};`,
                `  align-items: ${aItems};`
            );
        }

        cssLines.push(`  gap: ${gap}px;`, `  padding: ${pad}px;`, `}`);
        cssOutput.textContent = cssLines.join("\n");
    }

    modeBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            mode = btn.dataset.mode === "grid" ? "grid" : "flex";
            render();
        });
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESETS[btn.dataset.preset];
            if (!preset) return;
            mode = preset.mode;
            itemCount = preset.itemCount;
            if (gapRange) gapRange.value = String(preset.gap);
            if (padRange) padRange.value = String(preset.padding);

            if (preset.mode === "flex") {
                if (flexDirection) flexDirection.value = preset.flexDirection;
                if (flexWrap) flexWrap.value = preset.flexWrap;
                if (justifyContent) justifyContent.value = preset.justifyContent;
                if (alignItems) alignItems.value = preset.alignItems;
            } else {
                if (gridCols) gridCols.value = preset.gridCols;
                if (gridRows) gridRows.value = preset.gridRows;
                if (gridJustifyItems) gridJustifyItems.value = preset.gridJustifyItems;
                if (gridAlignItems) gridAlignItems.value = preset.gridAlignItems;
            }
            render();
        });
    });

    addItemBtn?.addEventListener("click", () => {
        if (itemCount < 16) {
            itemCount += 1;
            render();
        }
    });

    removeItemBtn?.addEventListener("click", () => {
        if (itemCount > 1) {
            itemCount -= 1;
            render();
        }
    });

    [
        flexDirection,
        flexWrap,
        justifyContent,
        alignItems,
        gridCols,
        gridRows,
        gridJustifyItems,
        gridAlignItems,
        gapRange,
        padRange,
    ].forEach((el) => {
        el?.addEventListener("input", render);
        el?.addEventListener("change", render);
    });

    copyCssBtn?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(cssOutput.textContent || "");
            copyCssBtn.textContent = "Copied!";
            setTimeout(() => {
                copyCssBtn.textContent = "Copy CSS";
            }, 1200);
        } catch {
            copyCssBtn.textContent = "Select & Copy";
        }
    });

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
import {
    ITEM_DEFAULTS,
    serializeLayoutStylesheet,
    normalizeDimension,
} from "./layoutSerializer.js";

function createInitialItems() {
    return [
        { ...ITEM_DEFAULTS, label: "Item 1" },
        { ...ITEM_DEFAULTS, label: "Item 2" },
        { ...ITEM_DEFAULTS, label: "Item 3" },
        { ...ITEM_DEFAULTS, label: "Item 4" },
    ];
}

function init() {
    const modeFlexBtn = document.getElementById("mode-flex-btn");
    const modeGridBtn = document.getElementById("mode-grid-btn");
    const flexControls = document.getElementById("flex-controls");
    const gridControls = document.getElementById("grid-controls");
    const flexItemControls = document.getElementById("flex-item-controls");
    const gridItemControls = document.getElementById("grid-item-controls");

    const flexDirEl = document.getElementById("flex-direction");
    const flexWrapEl = document.getElementById("flex-wrap");
    const flexJustifyEl = document.getElementById("flex-justify");
    const flexAlignEl = document.getElementById("flex-align");

    const gridColsEl = document.getElementById("grid-cols");
    const gridRowsEl = document.getElementById("grid-rows");
    const gridJustifyItemsEl = document.getElementById("grid-justify-items");
    const gridAlignItemsEl = document.getElementById("grid-align-items");

    const rowGapEl = document.getElementById("row-gap-input");
    const colGapEl = document.getElementById("col-gap-input");

    const selectedItemLabel = document.getElementById("selected-item-label");
    const addItemBtn = document.getElementById("add-item-btn");
    const removeItemBtn = document.getElementById("remove-item-btn");
    const itemGrowEl = document.getElementById("item-grow");
    const itemBasisEl = document.getElementById("item-basis");
    const itemGridColEl = document.getElementById("item-grid-col");
    const itemGridRowEl = document.getElementById("item-grid-row");
    const itemAlignSelfEl = document.getElementById("item-align-self");
    const itemOrderEl = document.getElementById("item-order");

    const guidesToggle = document.getElementById("guides-toggle");
    const liveStage = document.getElementById("live-stage");
    const shorthandToggle = document.getElementById("shorthand-toggle");
    const vendorToggle = document.getElementById("vendor-toggle");
    const copyCssBtn = document.getElementById("copy-css-btn");
    const cssOutput = document.getElementById("css-output");
    const copyStatus = document.getElementById("copy-status");

    if (!liveStage || !cssOutput) return;

    let mode = "flex";
    let items = createInitialItems();
    let selectedIndex = 0;

    function syncItemInspector() {
        selectedIndex = Math.max(0, Math.min(items.length - 1, selectedIndex));
        const current = items[selectedIndex];
        if (!current) return;

        if (selectedItemLabel) {
            selectedItemLabel.textContent = `#${selectedIndex + 1}`;
        }
        if (itemGrowEl) itemGrowEl.value = String(current.flexGrow);
        if (itemBasisEl) itemBasisEl.value = current.flexBasis;
        if (itemGridColEl) itemGridColEl.value = current.gridColumn;
        if (itemGridRowEl) itemGridRowEl.value = current.gridRow;
        if (itemAlignSelfEl) itemAlignSelfEl.value = current.alignSelf;
        if (itemOrderEl) itemOrderEl.value = String(current.order);
    }

    function render() {
        modeFlexBtn?.classList.toggle("is-active", mode === "flex");
        modeGridBtn?.classList.toggle("is-active", mode === "grid");
        if (flexControls) flexControls.hidden = mode !== "flex";
        if (gridControls) gridControls.hidden = mode !== "grid";
        if (flexItemControls) flexItemControls.hidden = mode !== "flex";
        if (gridItemControls) gridItemControls.hidden = mode !== "grid";

        const rowGap = normalizeDimension(rowGapEl?.value, "0px");
        const columnGap = normalizeDimension(colGapEl?.value, "0px");

        const layoutState =
            mode === "flex"
                ? {
                    mode: "flex",
                    display: "flex",
                    flexDirection: flexDirEl.value,
                    flexWrap: flexWrapEl.value,
                    justifyContent: flexJustifyEl.value,
                    alignItems: flexAlignEl.value,
                    rowGap,
                    columnGap,
                    items,
                }
                : {
                    mode: "grid",
                    display: "grid",
                    gridTemplateColumns: gridColsEl.value || "repeat(3, minmax(0, 1fr))",
                    gridTemplateRows: gridRowsEl.value || "auto",
                    justifyItems: gridJustifyItemsEl.value,
                    alignItems: gridAlignItemsEl.value,
                    rowGap,
                    columnGap,
                    items,
                };

        liveStage.style.cssText = "";
        liveStage.style.display = layoutState.display;
        liveStage.style.rowGap = layoutState.rowGap;
        liveStage.style.columnGap = layoutState.columnGap;

        if (mode === "flex") {
            liveStage.style.flexDirection = layoutState.flexDirection;
            liveStage.style.flexWrap = layoutState.flexWrap;
            liveStage.style.justifyContent = layoutState.justifyContent;
            liveStage.style.alignItems = layoutState.alignItems;
        } else {
            liveStage.style.gridTemplateColumns = layoutState.gridTemplateColumns;
            liveStage.style.gridTemplateRows = layoutState.gridTemplateRows;
            liveStage.style.justifyItems = layoutState.justifyItems;
            liveStage.style.alignItems = layoutState.alignItems;
        }

        liveStage.replaceChildren();
        items.forEach((item, idx) => {
            const box = document.createElement("div");
            box.className = "stage-item";
            if (idx === selectedIndex) {
                box.classList.add("is-selected");
            }

            if (mode === "flex") {
                box.style.flexGrow = String(item.flexGrow);
                box.style.flexShrink = String(item.flexShrink);
                box.style.flexBasis = item.flexBasis;
            } else {
                box.style.gridColumn = item.gridColumn;
                box.style.gridRow = item.gridRow;
            }
            box.style.alignSelf = item.alignSelf;
            box.style.order = String(item.order);

            const title = document.createElement("span");
            title.textContent = `#${idx + 1}`;
            const sub = document.createElement("small");
            sub.textContent =
                mode === "flex"
                    ? `grow:${item.flexGrow}`
                    : item.gridColumn !== "auto"
                        ? item.gridColumn
                        : "auto";

            box.append(title, sub);
            box.addEventListener("click", () => {
                selectedIndex = idx;
                syncItemInspector();
                render();
            });

            liveStage.appendChild(box);
        });

        cssOutput.textContent = serializeLayoutStylesheet(layoutState, {
            containerSelector: ".layout-container",
            itemSelectorPrefix: ".layout-item",
            useShorthand: Boolean(shorthandToggle?.checked),
            vendorFallbacks: Boolean(vendorToggle?.checked),
            omitDefaults: true,
        });
    }

    modeFlexBtn?.addEventListener("click", () => {
        mode = "flex";
        render();
    });

    modeGridBtn?.addEventListener("click", () => {
        mode = "grid";
        render();
    });

    [
        flexDirEl,
        flexWrapEl,
        flexJustifyEl,
        flexAlignEl,
        gridColsEl,
        gridRowsEl,
        gridJustifyItemsEl,
        gridAlignItemsEl,
        rowGapEl,
        colGapEl,
        shorthandToggle,
        vendorToggle,
    ].forEach((el) => {
        el?.addEventListener("input", render);
        el?.addEventListener("change", render);
    });

    itemGrowEl?.addEventListener("input", () => {
        items[selectedIndex].flexGrow = Math.max(0, Number(itemGrowEl.value) || 0);
        render();
    });

    itemBasisEl?.addEventListener("input", () => {
        items[selectedIndex].flexBasis = itemBasisEl.value.trim() || "auto";
        render();
    });

    itemGridColEl?.addEventListener("input", () => {
        items[selectedIndex].gridColumn = itemGridColEl.value.trim() || "auto";
        render();
    });

    itemGridRowEl?.addEventListener("input", () => {
        items[selectedIndex].gridRow = itemGridRowEl.value.trim() || "auto";
        render();
    });

    itemAlignSelfEl?.addEventListener("change", () => {
        items[selectedIndex].alignSelf = itemAlignSelfEl.value;
        render();
    });

    itemOrderEl?.addEventListener("input", () => {
        items[selectedIndex].order = Math.floor(Number(itemOrderEl.value) || 0);
        render();
    });

    addItemBtn?.addEventListener("click", () => {
        if (items.length >= 12) return;
        items.push({ ...ITEM_DEFAULTS, label: `Item ${items.length + 1}` });
        selectedIndex = items.length - 1;
        syncItemInspector();
        render();
    });

    removeItemBtn?.addEventListener("click", () => {
        if (items.length <= 1) return;
        items.splice(selectedIndex, 1);
        syncItemInspector();
        render();
    });

    guidesToggle?.addEventListener("change", () => {
        liveStage.classList.toggle("show-guides", Boolean(guidesToggle.checked));
    });

    copyCssBtn?.addEventListener("click", async () => {
        if (cssOutput.textContent && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(cssOutput.textContent);
            if (copyStatus) {
                copyStatus.textContent = "Copied optimized CSS rules to clipboard.";
                setTimeout(() => {
                    copyStatus.textContent = "";
                }, 1500);
            }
        }
    });

    syncItemInspector();
    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
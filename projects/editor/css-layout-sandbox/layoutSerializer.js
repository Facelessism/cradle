export const FLEX_DEFAULTS = Object.freeze({
    display: "flex",
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "flex-start",
    alignItems: "stretch",
    alignContent: "normal",
    rowGap: "0px",
    columnGap: "0px",
});

export const GRID_DEFAULTS = Object.freeze({
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gridTemplateRows: "auto",
    gridAutoFlow: "row",
    justifyItems: "stretch",
    alignItems: "stretch",
    justifyContent: "start",
    alignContent: "start",
    rowGap: "0px",
    columnGap: "0px",
});

export const ITEM_DEFAULTS = Object.freeze({
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: "auto",
    alignSelf: "auto",
    order: 0,
    gridColumn: "auto",
    gridRow: "auto",
});

function sanitizeSelector(selector, fallback) {
    const raw = typeof selector === "string" ? selector.trim() : "";
    if (!raw) return fallback;
    return raw.replace(/[{};<>]/g, "") || fallback;
}

export function normalizeDimension(value, fallback = "0px") {
    if (value === null || value === undefined || value === "") {
        return fallback;
    }
    const str = String(value).trim();
    if (/^-?\d+(?:\.\d+)?$/.test(str)) {
        return Number(str) === 0 ? "0px" : `${str}px`;
    }
    return str;
}

function isZeroDimension(value) {
    const normalized = normalizeDimension(value, "0px");
    return /^0(?:px|rem|em|%|vh|vw)?$/i.test(normalized);
}

export function optimizeGapShorthand(rowGap, columnGap) {
    const r = normalizeDimension(rowGap, "0px");
    const c = normalizeDimension(columnGap, "0px");

    if (isZeroDimension(r) && isZeroDimension(c)) {
        return null;
    }
    if (r === c) {
        return r;
    }
    return `${r} ${c}`;
}

export function optimizeFlexShorthand(item) {
    const grow = Number.isFinite(Number(item.flexGrow)) ? Number(item.flexGrow) : 0;
    const shrink = Number.isFinite(Number(item.flexShrink)) ? Number(item.flexShrink) : 1;
    const basis =
        item.flexBasis !== undefined && String(item.flexBasis).trim() !== ""
            ? String(item.flexBasis).trim()
            : "auto";

    if (grow === 0 && shrink === 1 && basis === "auto") {
        return null;
    }
    if (grow === 1 && shrink === 1 && (basis === "0%" || basis === "0px" || basis === "0")) {
        return "1";
    }
    if (grow === 1 && shrink === 1 && basis === "auto") {
        return "auto";
    }
    if (grow === 0 && shrink === 0 && basis === "auto") {
        return "none";
    }
    return `${grow} ${shrink} ${basis}`;
}

export function optimizePlaceContent(alignContent, justifyContent, mode) {
    const defaultVal = mode === "grid" ? "start" : "normal";
    const a = (alignContent || defaultVal).trim();
    const j = (justifyContent || defaultVal).trim();

    if (a === defaultVal && j === defaultVal) {
        return [];
    }
    if (a === j && a !== "normal" && a !== "space-between" && a !== "space-around" && a !== "space-evenly") {
        return [["place-content", a]];
    }
    const entries = [];
    if (j !== defaultVal) entries.push(["justify-content", j]);
    if (a !== defaultVal) entries.push(["align-content", a]);
    return entries;
}

export function optimizePlaceItems(alignItems, justifyItems) {
    const a = (alignItems || "stretch").trim();
    const j = (justifyItems || "stretch").trim();

    if (a === "stretch" && j === "stretch") {
        return [];
    }
    if (a === j) {
        return [["place-items", a]];
    }
    const entries = [];
    if (alignItems !== undefined && a !== "stretch") {
        entries.push(["align-items", a]);
    }
    if (justifyItems !== undefined && j !== "stretch") {
        entries.push(["justify-items", j]);
    }
    return entries;
}

function expandWithVendorFallbacks(declarations, includeVendorFallbacks) {
    if (!includeVendorFallbacks) {
        return declarations.slice();
    }

    const expanded = [];
    for (const [prop, val] of declarations) {
        if (prop === "display" && val === "flex") {
            expanded.push(["display", "-webkit-box"]);
            expanded.push(["display", "-ms-flexbox"]);
            expanded.push(["display", "flex"]);
        } else if (prop === "display" && val === "inline-flex") {
            expanded.push(["display", "-webkit-inline-box"]);
            expanded.push(["display", "-ms-inline-flexbox"]);
            expanded.push(["display", "inline-flex"]);
        } else if (prop === "flex-direction") {
            expanded.push(["-webkit-box-orient", val.startsWith("column") ? "vertical" : "horizontal"]);
            expanded.push(["-webkit-box-direction", val.endsWith("reverse") ? "reverse" : "normal"]);
            expanded.push(["-ms-flex-direction", val]);
            expanded.push(["flex-direction", val]);
        } else if (prop === "flex-wrap") {
            expanded.push(["-ms-flex-wrap", val]);
            expanded.push(["flex-wrap", val]);
        } else if (prop === "justify-content") {
            const legacyMap = {
                "flex-start": "start",
                "flex-end": "end",
                center: "center",
                "space-between": "justify",
            };
            if (legacyMap[val]) {
                expanded.push(["-webkit-box-pack", legacyMap[val]]);
                expanded.push(["-ms-flex-pack", legacyMap[val]]);
            }
            expanded.push(["justify-content", val]);
        } else if (prop === "align-items") {
            const legacyMap = {
                "flex-start": "start",
                "flex-end": "end",
                center: "center",
                baseline: "baseline",
                stretch: "stretch",
            };
            if (legacyMap[val]) {
                expanded.push(["-webkit-box-align", legacyMap[val]]);
                expanded.push(["-ms-flex-align", legacyMap[val]]);
            }
            expanded.push(["align-items", val]);
        } else if (prop === "flex") {
            expanded.push(["-webkit-box-flex", val.split(" ")[0] === "1" ? "1" : "0"]);
            expanded.push(["-ms-flex", val]);
            expanded.push(["flex", val]);
        } else if (prop === "align-self") {
            expanded.push(["-ms-flex-item-align", val === "flex-start" ? "start" : val === "flex-end" ? "end" : val]);
            expanded.push(["align-self", val]);
        } else if (prop === "order") {
            expanded.push(["-webkit-box-ordinal-group", String(Number(val) + 1)]);
            expanded.push(["-ms-flex-order", val]);
            expanded.push(["order", val]);
        } else {
            expanded.push([prop, val]);
        }
    }

    return expanded;
}

function formatCssBlock(selector, declarations, minify = false) {
    if (!declarations || declarations.length === 0) {
        return "";
    }
    if (minify) {
        const body = declarations.map(([p, v]) => `${p}:${v}`).join(";");
        return `${selector}{${body}}`;
    }
    const lines = declarations.map(([p, v]) => `  ${p}: ${v};`);
    return `${selector} {\n${lines.join("\n")}\n}`;
}

export function serializeContainerRule(config, options = {}) {
    const mode = config?.mode === "grid" ? "grid" : "flex";
    const selector = sanitizeSelector(options.containerSelector, ".layout-container");
    const omitDefaults = options.omitDefaults !== false;
    const useShorthand = options.useShorthand !== false;
    const vendorFallbacks = Boolean(options.vendorFallbacks);
    const minify = Boolean(options.minify);

    const rawDeclarations = [];

    if (mode === "flex") {
        const state = { ...FLEX_DEFAULTS, ...(config || {}) };
        rawDeclarations.push(["display", state.display === "inline-flex" ? "inline-flex" : "flex"]);

        if (!omitDefaults || state.flexDirection !== FLEX_DEFAULTS.flexDirection) {
            rawDeclarations.push(["flex-direction", state.flexDirection]);
        }
        if (!omitDefaults || state.flexWrap !== FLEX_DEFAULTS.flexWrap) {
            rawDeclarations.push(["flex-wrap", state.flexWrap]);
        }

        if (useShorthand) {
            rawDeclarations.push(
                ...optimizePlaceContent(state.alignContent, state.justifyContent, "flex")
            );
        } else {
            if (!omitDefaults || state.justifyContent !== FLEX_DEFAULTS.justifyContent) {
                rawDeclarations.push(["justify-content", state.justifyContent]);
            }
            if (!omitDefaults || state.alignContent !== FLEX_DEFAULTS.alignContent) {
                rawDeclarations.push(["align-content", state.alignContent]);
            }
        }

        if (!omitDefaults || state.alignItems !== FLEX_DEFAULTS.alignItems) {
            rawDeclarations.push(["align-items", state.alignItems]);
        }
    } else {
        const state = { ...GRID_DEFAULTS, ...(config || {}) };
        rawDeclarations.push(["display", state.display === "inline-grid" ? "inline-grid" : "grid"]);

        if (state.gridTemplateColumns && state.gridTemplateColumns.trim()) {
            rawDeclarations.push(["grid-template-columns", state.gridTemplateColumns.trim()]);
        }
        if (
            state.gridTemplateRows &&
            state.gridTemplateRows.trim() &&
            (!omitDefaults || state.gridTemplateRows.trim() !== GRID_DEFAULTS.gridTemplateRows)
        ) {
            rawDeclarations.push(["grid-template-rows", state.gridTemplateRows.trim()]);
        }
        if (!omitDefaults || state.gridAutoFlow !== GRID_DEFAULTS.gridAutoFlow) {
            rawDeclarations.push(["grid-auto-flow", state.gridAutoFlow]);
        }

        if (useShorthand) {
            rawDeclarations.push(...optimizePlaceItems(state.alignItems, state.justifyItems));
            rawDeclarations.push(
                ...optimizePlaceContent(state.alignContent, state.justifyContent, "grid")
            );
        } else {
            if (!omitDefaults || state.justifyItems !== GRID_DEFAULTS.justifyItems) {
                rawDeclarations.push(["justify-items", state.justifyItems]);
            }
            if (!omitDefaults || state.alignItems !== GRID_DEFAULTS.alignItems) {
                rawDeclarations.push(["align-items", state.alignItems]);
            }
            if (!omitDefaults || state.justifyContent !== GRID_DEFAULTS.justifyContent) {
                rawDeclarations.push(["justify-content", state.justifyContent]);
            }
            if (!omitDefaults || state.alignContent !== GRID_DEFAULTS.alignContent) {
                rawDeclarations.push(["align-content", state.alignContent]);
            }
        }
    }

    const rowGap = normalizeDimension(config?.rowGap, "0px");
    const columnGap = normalizeDimension(config?.columnGap, "0px");

    if (useShorthand) {
        const gapVal = optimizeGapShorthand(rowGap, columnGap);
        if (gapVal) {
            rawDeclarations.push(["gap", gapVal]);
        }
    } else {
        if (!omitDefaults || !isZeroDimension(rowGap)) {
            rawDeclarations.push(["row-gap", rowGap]);
        }
        if (!omitDefaults || !isZeroDimension(columnGap)) {
            rawDeclarations.push(["column-gap", columnGap]);
        }
    }

    const finalDeclarations = expandWithVendorFallbacks(rawDeclarations, vendorFallbacks);
    return formatCssBlock(selector, finalDeclarations, minify);
}

export function serializeChildRules(items, mode = "flex", options = {}) {
    if (!Array.isArray(items) || items.length === 0) {
        return [];
    }

    const baseSelector = sanitizeSelector(options.itemSelectorPrefix, ".layout-item");
    const omitDefaults = options.omitDefaults !== false;
    const useShorthand = options.useShorthand !== false;
    const vendorFallbacks = Boolean(options.vendorFallbacks);
    const minify = Boolean(options.minify);

    const blocks = [];

    items.forEach((rawItem, idx) => {
        const item = { ...ITEM_DEFAULTS, ...(rawItem || {}) };
        const selector = item.selector
            ? sanitizeSelector(item.selector, `${baseSelector}:nth-child(${idx + 1})`)
            : `${baseSelector}:nth-child(${idx + 1})`;

        const declarations = [];

        if (mode === "flex") {
            if (useShorthand) {
                const flexShorthand = optimizeFlexShorthand(item);
                if (flexShorthand) {
                    declarations.push(["flex", flexShorthand]);
                }
            } else {
                if (!omitDefaults || Number(item.flexGrow) !== ITEM_DEFAULTS.flexGrow) {
                    declarations.push(["flex-grow", String(Number(item.flexGrow))]);
                }
                if (!omitDefaults || Number(item.flexShrink) !== ITEM_DEFAULTS.flexShrink) {
                    declarations.push(["flex-shrink", String(Number(item.flexShrink))]);
                }
                if (!omitDefaults || String(item.flexBasis).trim() !== ITEM_DEFAULTS.flexBasis) {
                    declarations.push(["flex-basis", String(item.flexBasis).trim()]);
                }
            }
        } else {
            if (item.gridColumn && (!omitDefaults || item.gridColumn.trim() !== "auto")) {
                declarations.push(["grid-column", item.gridColumn.trim()]);
            }
            if (item.gridRow && (!omitDefaults || item.gridRow.trim() !== "auto")) {
                declarations.push(["grid-row", item.gridRow.trim()]);
            }
        }

        if (item.alignSelf && (!omitDefaults || item.alignSelf !== "auto")) {
            declarations.push(["align-self", item.alignSelf]);
        }

        if (Number.isInteger(Number(item.order)) && (!omitDefaults || Number(item.order) !== 0)) {
            declarations.push(["order", String(Number(item.order))]);
        }

        if (declarations.length > 0) {
            const expanded = expandWithVendorFallbacks(declarations, vendorFallbacks);
            blocks.push(formatCssBlock(selector, expanded, minify));
        }
    });

    return blocks;
}

export function serializeLayoutStylesheet(layoutState, options = {}) {
    const mode = layoutState?.mode === "grid" ? "grid" : "flex";
    const containerBlock = serializeContainerRule(layoutState, options);
    const childBlocks = serializeChildRules(layoutState?.items || [], mode, options);
    const allBlocks = [containerBlock, ...childBlocks].filter(Boolean);
    return options.minify ? allBlocks.join("") : allBlocks.join("\n\n");
}
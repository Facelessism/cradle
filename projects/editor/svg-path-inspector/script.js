import {
    PRESET_PATHS,
    parsePathCommands,
    normalizeToAbsolute,
    serializeCommands,
    computePathBoundingBox,
    extractControlHandles,
    roundNumber,
} from "./pathParser.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
    }
    return el;
}

function init() {
    const pathInput = document.getElementById("path-input");
    const optimizedOutput = document.getElementById("optimized-output");
    const precisionRange = document.getElementById("precision-range");
    const precisionVal = document.getElementById("precision-val");
    const compactToggle = document.getElementById("compact-toggle");
    const showBboxToggle = document.getElementById("show-bbox-toggle");
    const showHandlesToggle = document.getElementById("show-handles-toggle");
    const statusBanner = document.getElementById("status-banner");
    const bboxBadge = document.getElementById("bbox-badge");
    const pathMetrics = document.getElementById("path-metrics");
    const commandsTableWrap = document.getElementById("commands-table-wrap");
    const renderedPath = document.getElementById("rendered-path");
    const bboxRect = document.getElementById("bbox-rect");
    const handlesLayer = document.getElementById("handles-layer");
    const anchorsLayer = document.getElementById("anchors-layer");
    const previewSvg = document.getElementById("preview-svg");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");

    if (!pathInput || !optimizedOutput || !renderedPath || !previewSvg) return;

    function update() {
        try {
            const rawD = pathInput.value;
            const precision = Number(precisionRange?.value ?? 1);
            const compact = Boolean(compactToggle?.checked);
            if (precisionVal) precisionVal.textContent = String(precision);

            const rawCommands = parsePathCommands(rawD);
            const absCommands = normalizeToAbsolute(rawCommands);
            const optimizedD = serializeCommands(absCommands, { precision, compact });
            const bbox = computePathBoundingBox(absCommands);
            const { anchors, handles } = extractControlHandles(absCommands);

            optimizedOutput.value = optimizedD;
            renderedPath.setAttribute("d", optimizedD);

            const pad = 24;
            const vbX = bbox.minX - pad;
            const vbY = bbox.minY - pad;
            const vbW = Math.max(40, bbox.width + pad * 2);
            const vbH = Math.max(40, bbox.height + pad * 2);
            previewSvg.setAttribute("viewBox", `${vbX} ${vbY} ${vbW} ${vbH}`);

            if (bboxRect) {
                if (showBboxToggle?.checked && bbox.width >= 0) {
                    bboxRect.setAttribute("x", String(bbox.minX));
                    bboxRect.setAttribute("y", String(bbox.minY));
                    bboxRect.setAttribute("width", String(bbox.width));
                    bboxRect.setAttribute("height", String(bbox.height));
                    bboxRect.style.display = "inline";
                } else {
                    bboxRect.style.display = "none";
                }
            }

            if (handlesLayer && anchorsLayer) {
                handlesLayer.replaceChildren();
                anchorsLayer.replaceChildren();

                if (showHandlesToggle?.checked) {
                    for (const h of handles) {
                        handlesLayer.appendChild(
                            createSvgEl("line", {
                                x1: h.fromX,
                                y1: h.fromY,
                                x2: h.toX,
                                y2: h.toY,
                                stroke: "#f59e0b",
                                "stroke-width": 1.1,
                                "stroke-dasharray": "3 2",
                            })
                        );
                        handlesLayer.appendChild(
                            createSvgEl("circle", {
                                cx: h.toX,
                                cy: h.toY,
                                r: 3,
                                fill: "#f59e0b",
                            })
                        );
                    }

                    for (const a of anchors) {
                        anchorsLayer.appendChild(
                            createSvgEl("circle", {
                                cx: a.x,
                                cy: a.y,
                                r: 3.5,
                                fill: "#10b981",
                                stroke: "#090e1c",
                                "stroke-width": 1,
                            })
                        );
                    }
                }
            }

            const rawLen = rawD.trim().length;
            const optLen = optimizedD.length;
            const savings = rawLen > 0 ? Math.round(((rawLen - optLen) / rawLen) * 100) : 0;

            if (bboxBadge) {
                bboxBadge.textContent = `${roundNumber(bbox.width, 1)} × ${roundNumber(bbox.height, 1)} px`;
            }

            if (pathMetrics) {
                pathMetrics.replaceChildren();
                const items = [
                    ["Commands", `${absCommands.length}`],
                    ["Anchors / Handles", `${anchors.length} / ${handles.length}`],
                    ["Raw Bytes", `${rawLen}`],
                    ["Optimized Bytes", `${optLen} (${savings >= 0 ? `-${savings}\%` : `+${Math.abs(savings)}%`})`],
                ];
                for (const [k, v] of items) {
                    const tile = document.createElement("div");
                    tile.className = "metric-tile";
                    const dt = document.createElement("dt");
                    dt.textContent = k;
                    const dd = document.createElement("dd");
                    dd.textContent = v;
                    tile.append(dt, dd);
                    pathMetrics.appendChild(tile);
                }
            }

            if (commandsTableWrap) {
                commandsTableWrap.replaceChildren();
                const table = document.createElement("table");
                const thead = document.createElement("thead");
                const hTr = document.createElement("tr");
                for (const col of ["#", "Cmd", "Absolute Coordinates"]) {
                    const th = document.createElement("th");
                    th.textContent = col;
                    hTr.appendChild(th);
                }
                thead.appendChild(hTr);
                table.appendChild(thead);

                const tbody = document.createElement("tbody");
                absCommands.forEach((cmd, idx) => {
                    const tr = document.createElement("tr");
                    const iTd = document.createElement("td");
                    iTd.textContent = String(idx + 1);
                    const cTd = document.createElement("td");
                    cTd.textContent = cmd.code;
                    const vTd = document.createElement("td");
                    vTd.textContent = cmd.values.length
                        ? cmd.values.map((val) => roundNumber(val, precision)).join(", ")
                        : "(close path)";
                    tr.append(iTd, cTd, vTd);
                    tbody.appendChild(tr);
                });
                table.appendChild(tbody);
                commandsTableWrap.appendChild(table);
            }

            statusBanner.classList.remove("is-error");
            statusBanner.textContent = `Parsed ${absCommands.length} absolute SVG command(s) cleanly.`;
        } catch (err) {
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
            optimizedOutput.value = "";
            if (commandsTableWrap) commandsTableWrap.replaceChildren();
        }
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_PATHS[btn.dataset.preset];
            if (!preset) return;
            pathInput.value = preset.d;
            update();
        });
    });

    [pathInput, precisionRange, compactToggle, showBboxToggle, showHandlesToggle].forEach((el) => {
        el?.addEventListener("input", update);
        el?.addEventListener("change", update);
    });

    pathInput.value = PRESET_PATHS.heart.d;
    update();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
import {
    snapPoint,
    serializePathCommands,
    getReflectedControlPoint,
    computeAutoViewBox,
    buildSvgMarkup,
    createDefaultCommands,
} from "./pathBuilder.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgElement(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) {
        el.setAttribute(key, String(value));
    }
    return el;
}

function init() {
    const editorSvg = document.getElementById("editor-svg");
    const guidesLayer = document.getElementById("guides-layer");
    const activePath = document.getElementById("active-path");
    const handlesLayer = document.getElementById("handles-layer");
    const pointerCoordsEl = document.getElementById("pointer-coords");
    const viewboxReadoutEl = document.getElementById("viewbox-readout");
    const snapToggle = document.getElementById("snap-toggle");
    const gridSizeSelect = document.getElementById("grid-size-select");
    const gridSizeLabel = document.getElementById("grid-size-label");
    const precisionSelect = document.getElementById("precision-select");
    const strokeColorInput = document.getElementById("stroke-color");
    const fillModeSelect = document.getElementById("fill-mode");
    const minifyToggle = document.getElementById("minify-toggle");
    const segmentsListEl = document.getElementById("segments-list");
    const svgOutputEl = document.getElementById("svg-output");
    const copyDBtn = document.getElementById("copy-d-btn");
    const copySvgBtn = document.getElementById("copy-svg-btn");
    const copyStatusEl = document.getElementById("copy-status");
    const toggleCloseBtn = document.getElementById("toggle-close-btn");
    const resetPathBtn = document.getElementById("reset-path-btn");
    const addButtons = document.querySelectorAll(".chip[data-add]");

    if (!editorSvg || !guidesLayer || !activePath || !handlesLayer) return;

    let commands = createDefaultCommands();
    let activeDrag = null;

    function getSvgPoint(clientX, clientY) {
        const rect = editorSvg.getBoundingClientRect();
        const rawX = ((clientX - rect.left) / rect.width) * 620;
        const rawY = ((clientY - rect.top) / rect.height) * 420;
        const clampedX = Math.max(10, Math.min(610, rawX));
        const clampedY = Math.max(10, Math.min(410, rawY));
        const gridStep = Number(gridSizeSelect.value) || 10;
        return snapPoint(
            { x: clampedX, y: clampedY },
            gridStep,
            Boolean(snapToggle?.checked)
        );
    }

    function resolveFillValue(strokeColor) {
        const mode = fillModeSelect?.value || "tinted";
        if (mode === "none") return "none";
        if (mode === "solid") return strokeColor;
        return `${strokeColor}26`;
    }

    function renderSegmentsList(precision) {
        if (!segmentsListEl) return;
        segmentsListEl.replaceChildren();

        commands.forEach((cmd, idx) => {
            const row = document.createElement("div");
            row.className = "segment-row";

            const code = document.createElement("span");
            code.textContent = `#${idx + 1}  ${serializePathCommands([cmd], { precision })}`;
            row.appendChild(code);

            if (idx > 0) {
                const removeBtn = document.createElement("button");
                removeBtn.type = "button";
                removeBtn.className = "segment-remove";
                removeBtn.title = `Remove ${cmd.type} command`;
                removeBtn.setAttribute("aria-label", `Remove segment ${idx + 1}`);
                removeBtn.textContent = "×";
                removeBtn.addEventListener("click", () => {
                    commands.splice(idx, 1);
                    render();
                });
                row.appendChild(removeBtn);
            }

            segmentsListEl.appendChild(row);
        });
    }

    function render() {
        const precision = Number(precisionSelect?.value ?? 2);
        const minify = Boolean(minifyToggle?.checked);
        const strokeColor = strokeColorInput?.value || "#38bdf8";
        const fillValue = resolveFillValue(strokeColor);

        const dString = serializePathCommands(commands, { precision, minify });
        activePath.setAttribute("d", dString);
        activePath.setAttribute("stroke", strokeColor);
        activePath.setAttribute("fill", fillValue);

        const autoBox = computeAutoViewBox(commands, { padding: 20, precision });
        if (viewboxReadoutEl) {
            viewboxReadoutEl.textContent = `Auto viewBox: ${autoBox.viewBox}`;
        }

        if (svgOutputEl) {
            svgOutputEl.value = buildSvgMarkup(commands, {
                precision,
                minify,
                stroke: strokeColor,
                fill: fillModeSelect?.value === "none" ? "none" : fillValue,
                padding: 20,
            });
        }

        guidesLayer.replaceChildren();
        handlesLayer.replaceChildren();

        let prevAnchor = null;

        commands.forEach((cmd, index) => {
            if (cmd.type === "M" || cmd.type === "L") {
                const anchorCircle = createSvgElement("circle", {
                    cx: cmd.x,
                    cy: cmd.y,
                    r: 6,
                    class: "handle-anchor",
                    "data-index": index,
                    "data-key": "anchor",
                });
                handlesLayer.appendChild(anchorCircle);
                prevAnchor = { x: cmd.x, y: cmd.y };
            } else if (cmd.type === "Q") {
                if (prevAnchor) {
                    guidesLayer.appendChild(
                        createSvgElement("line", {
                            x1: prevAnchor.x,
                            y1: prevAnchor.y,
                            x2: cmd.cx,
                            y2: cmd.cy,
                            stroke: "#f472b6",
                            "stroke-opacity": "0.65",
                            "stroke-dasharray": "4 3",
                        })
                    );
                }
                guidesLayer.appendChild(
                    createSvgElement("line", {
                        x1: cmd.cx,
                        y1: cmd.cy,
                        x2: cmd.x,
                        y2: cmd.y,
                        stroke: "#f472b6",
                        "stroke-opacity": "0.65",
                        "stroke-dasharray": "4 3",
                    })
                );

                handlesLayer.appendChild(
                    createSvgElement("circle", {
                        cx: cmd.cx,
                        cy: cmd.cy,
                        r: 5,
                        class: "handle-control",
                        "data-index": index,
                        "data-key": "c",
                    })
                );
                handlesLayer.appendChild(
                    createSvgElement("circle", {
                        cx: cmd.x,
                        cy: cmd.y,
                        r: 6,
                        class: "handle-anchor",
                        "data-index": index,
                        "data-key": "anchor",
                    })
                );
                prevAnchor = { x: cmd.x, y: cmd.y };
            } else if (cmd.type === "C") {
                if (prevAnchor) {
                    guidesLayer.appendChild(
                        createSvgElement("line", {
                            x1: prevAnchor.x,
                            y1: prevAnchor.y,
                            x2: cmd.c1x,
                            y2: cmd.c1y,
                            stroke: "#f472b6",
                            "stroke-opacity": "0.65",
                            "stroke-dasharray": "4 3",
                        })
                    );
                }
                guidesLayer.appendChild(
                    createSvgElement("line", {
                        x1: cmd.c2x,
                        y1: cmd.c2y,
                        x2: cmd.x,
                        y2: cmd.y,
                        stroke: "#f472b6",
                        "stroke-opacity": "0.65",
                        "stroke-dasharray": "4 3",
                    })
                );

                handlesLayer.appendChild(
                    createSvgElement("circle", {
                        cx: cmd.c1x,
                        cy: cmd.c1y,
                        r: 5,
                        class: "handle-control",
                        "data-index": index,
                        "data-key": "c1",
                    })
                );
                handlesLayer.appendChild(
                    createSvgElement("circle", {
                        cx: cmd.c2x,
                        cy: cmd.c2y,
                        r: 5,
                        class: "handle-control",
                        "data-index": index,
                        "data-key": "c2",
                    })
                );
                handlesLayer.appendChild(
                    createSvgElement("circle", {
                        cx: cmd.x,
                        cy: cmd.y,
                        r: 6,
                        class: "handle-anchor",
                        "data-index": index,
                        "data-key": "anchor",
                    })
                );
                prevAnchor = { x: cmd.x, y: cmd.y };
            } else if (cmd.type === "S") {
                const reflected = getReflectedControlPoint(commands, index);
                if (prevAnchor && reflected) {
                    guidesLayer.appendChild(
                        createSvgElement("line", {
                            x1: prevAnchor.x,
                            y1: prevAnchor.y,
                            x2: reflected.x,
                            y2: reflected.y,
                            stroke: "#a78bfa",
                            "stroke-opacity": "0.65",
                            "stroke-dasharray": "3 3",
                        })
                    );
                    handlesLayer.appendChild(
                        createSvgElement("circle", {
                            cx: reflected.x,
                            cy: reflected.y,
                            r: 4.5,
                            class: "handle-reflected",
                        })
                    );
                }
                guidesLayer.appendChild(
                    createSvgElement("line", {
                        x1: cmd.c2x,
                        y1: cmd.c2y,
                        x2: cmd.x,
                        y2: cmd.y,
                        stroke: "#f472b6",
                        "stroke-opacity": "0.65",
                        "stroke-dasharray": "4 3",
                    })
                );

                handlesLayer.appendChild(
                    createSvgElement("circle", {
                        cx: cmd.c2x,
                        cy: cmd.c2y,
                        r: 5,
                        class: "handle-control",
                        "data-index": index,
                        "data-key": "c2",
                    })
                );
                handlesLayer.appendChild(
                    createSvgElement("circle", {
                        cx: cmd.x,
                        cy: cmd.y,
                        r: 6,
                        class: "handle-anchor",
                        "data-index": index,
                        "data-key": "anchor",
                    })
                );
                prevAnchor = { x: cmd.x, y: cmd.y };
            }
        });

        renderSegmentsList(precision);
    }

    handlesLayer.addEventListener("pointerdown", (e) => {
        const target = e.target;
        if (!(target instanceof SVGCircleElement)) return;
        const indexAttr = target.getAttribute("data-index");
        const keyAttr = target.getAttribute("data-key");
        if (indexAttr === null || !keyAttr) return;

        activeDrag = {
            index: Number(indexAttr),
            key: keyAttr,
        };
        editorSvg.setPointerCapture(e.pointerId);
    });

    editorSvg.addEventListener("pointermove", (e) => {
        const pt = getSvgPoint(e.clientX, e.clientY);
        if (pointerCoordsEl) {
            pointerCoordsEl.textContent = `Pointer: (${pt.x}, ${pt.y})`;
        }

        if (!activeDrag) return;
        const cmd = commands[activeDrag.index];
        if (!cmd) return;

        if (activeDrag.key === "anchor") {
            cmd.x = pt.x;
            cmd.y = pt.y;
        } else if (activeDrag.key === "c") {
            cmd.cx = pt.x;
            cmd.cy = pt.y;
        } else if (activeDrag.key === "c1") {
            cmd.c1x = pt.x;
            cmd.c1y = pt.y;
        } else if (activeDrag.key === "c2") {
            cmd.c2x = pt.x;
            cmd.c2y = pt.y;
        }

        render();
    });

    editorSvg.addEventListener("pointerup", (e) => {
        if (activeDrag) {
            activeDrag = null;
            editorSvg.releasePointerCapture(e.pointerId);
        }
    });

    addButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            const cmdType = btn.dataset.add;
            const hasClose = commands[commands.length - 1]?.type === "Z";
            if (hasClose) {
                commands.pop();
            }

            const lastAnchor = [...commands]
                .reverse()
                .find((c) => typeof c.x === "number" && typeof c.y === "number") || {
                x: 100,
                y: 200,
            };
            const nextX = Math.min(580, lastAnchor.x + 70);
            const nextY = lastAnchor.y > 220 ? lastAnchor.y - 60 : lastAnchor.y + 60;

            if (cmdType === "L") {
                commands.push({ type: "L", x: nextX, y: nextY });
            } else if (cmdType === "Q") {
                commands.push({
                    type: "Q",
                    cx: Math.round((lastAnchor.x + nextX) / 2),
                    cy: Math.max(30, nextY - 60),
                    x: nextX,
                    y: nextY,
                });
            } else if (cmdType === "C") {
                commands.push({
                    type: "C",
                    c1x: lastAnchor.x + 20,
                    c1y: Math.max(30, lastAnchor.y - 70),
                    c2x: nextX - 20,
                    c2y: Math.min(390, nextY + 70),
                    x: nextX,
                    y: nextY,
                });
            } else if (cmdType === "S") {
                commands.push({
                    type: "S",
                    c2x: nextX - 20,
                    c2y: Math.max(30, nextY - 70),
                    x: nextX,
                    y: nextY,
                });
            }

            if (hasClose) {
                commands.push({ type: "Z" });
            }
            render();
        });
    });

    toggleCloseBtn?.addEventListener("click", () => {
        if (commands[commands.length - 1]?.type === "Z") {
            commands.pop();
        } else {
            commands.push({ type: "Z" });
        }
        render();
    });

    resetPathBtn?.addEventListener("click", () => {
        commands = createDefaultCommands();
        render();
    });

    gridSizeSelect?.addEventListener("change", () => {
        if (gridSizeLabel) {
            gridSizeLabel.textContent = gridSizeSelect.value;
        }
    });

    [snapToggle, precisionSelect, strokeColorInput, fillModeSelect, minifyToggle].forEach(
        (el) => {
            el?.addEventListener("change", render);
            el?.addEventListener("input", render);
        }
    );

    async function copyText(text, successMsg) {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            if (copyStatusEl) {
                copyStatusEl.textContent = successMsg;
                setTimeout(() => {
                    if (copyStatusEl.textContent === successMsg) {
                        copyStatusEl.textContent = "";
                    }
                }, 1600);
            }
        }
    }

    copyDBtn?.addEventListener("click", () => {
        const precision = Number(precisionSelect?.value ?? 2);
        const minify = Boolean(minifyToggle?.checked);
        const dOnly = serializePathCommands(commands, { precision, minify });
        copyText(dOnly, 'Copied path d="..." attribute to clipboard.');
    });

    copySvgBtn?.addEventListener("click", () => {
        if (svgOutputEl) {
            copyText(svgOutputEl.value, "Copied auto-fitted <svg> snippet to clipboard.");
        }
    });

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
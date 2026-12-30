import {
    createPresetNodes,
    nodesToPathD,
    estimateCubicLength,
} from "./bezierMath.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
    }
    return el;
}

function init() {
    const svg = document.getElementById("editor-svg");
    const pathOutput = document.getElementById("path-d-output");
    const lengthBadge = document.getElementById("length-badge");
    const closedToggle = document.getElementById("closed-toggle");
    const handlesToggle = document.getElementById("handles-toggle");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const addNodeBtn = document.getElementById("add-node-btn");
    const removeNodeBtn = document.getElementById("remove-node-btn");
    const copyBtn = document.getElementById("copy-d-btn");

    if (!svg || !pathOutput) return;

    let nodes = createPresetNodes("wave");
    let closed = false;
    let dragging = null;

    function computeTotalLength() {
        let total = 0;
        for (let i = 1; i < nodes.length; i += 1) {
            const a = nodes[i - 1];
            const b = nodes[i];
            total += estimateCubicLength(a, a.out, b.in, b, 32);
        }
        if (closed && nodes.length > 1) {
            const last = nodes[nodes.length - 1];
            const first = nodes[0];
            total += estimateCubicLength(last, last.out, first.in, first, 32);
        }
        return total;
    }

    function render() {
        svg.replaceChildren();
        const d = nodesToPathD(nodes, closed, 1);
        pathOutput.value = d;
        if (lengthBadge) {
            lengthBadge.textContent = `Length: ${Math.round(computeTotalLength())} px`;
        }

        for (let x = 40; x < 480; x += 40) {
            svg.appendChild(
                createSvgEl("line", {
                    x1: x,
                    y1: 0,
                    x2: x,
                    y2: 360,
                    stroke: "rgba(148,163,184,0.08)",
                    "stroke-width": 1,
                })
            );
        }
        for (let y = 40; y < 360; y += 40) {
            svg.appendChild(
                createSvgEl("line", {
                    x1: 0,
                    y1: y,
                    x2: 480,
                    y2: y,
                    stroke: "rgba(148,163,184,0.08)",
                    "stroke-width": 1,
                })
            );
        }

        if (d) {
            svg.appendChild(
                createSvgEl("path", {
                    d,
                    fill: closed ? "rgba(56,189,248,0.16)" : "none",
                    stroke: "#38bdf8",
                    "stroke-width": 3,
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round",
                })
            );
        }

        if (handlesToggle?.checked) {
            nodes.forEach((n, idx) => {
                svg.appendChild(
                    createSvgEl("line", {
                        x1: n.x,
                        y1: n.y,
                        x2: n.in.x,
                        y2: n.in.y,
                        stroke: "rgba(245,158,11,0.65)",
                        "stroke-width": 1.2,
                        "stroke-dasharray": "3 2",
                    })
                );
                svg.appendChild(
                    createSvgEl("line", {
                        x1: n.x,
                        y1: n.y,
                        x2: n.out.x,
                        y2: n.out.y,
                        stroke: "rgba(245,158,11,0.65)",
                        "stroke-width": 1.2,
                        "stroke-dasharray": "3 2",
                    })
                );
                svg.appendChild(
                    createSvgEl("circle", {
                        cx: n.in.x,
                        cy: n.in.y,
                        r: 5,
                        fill: "#f59e0b",
                        class: "drag-node",
                        "data-idx": idx,
                        "data-part": "in",
                    })
                );
                svg.appendChild(
                    createSvgEl("circle", {
                        cx: n.out.x,
                        cy: n.out.y,
                        r: 5,
                        fill: "#f59e0b",
                        class: "drag-node",
                        "data-idx": idx,
                        "data-part": "out",
                    })
                );
            });
        }

        nodes.forEach((n, idx) => {
            svg.appendChild(
                createSvgEl("circle", {
                    cx: n.x,
                    cy: n.y,
                    r: 7,
                    fill: "#10b981",
                    stroke: "#ffffff",
                    "stroke-width": 2,
                    class: "drag-node",
                    "data-idx": idx,
                    "data-part": "anchor",
                })
            );
        });
    }

    function pointerToSvg(e) {
        const rect = svg.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(480, ((e.clientX - rect.left) / rect.width) * 480)),
            y: Math.max(0, Math.min(360, ((e.clientY - rect.top) / rect.height) * 360)),
        };
    }

    svg.addEventListener("pointerdown", (e) => {
        const target = e.target;
        if (target instanceof Element && target.dataset.part) {
            dragging = {
                idx: Number(target.dataset.idx),
                part: target.dataset.part,
            };
            svg.setPointerCapture?.(e.pointerId);
        }
    });

    svg.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const pt = pointerToSvg(e);
        const node = nodes[dragging.idx];
        if (!node) return;

        if (dragging.part === "anchor") {
            const dx = pt.x - node.x;
            const dy = pt.y - node.y;
            node.x = pt.x;
            node.y = pt.y;
            node.in.x += dx;
            node.in.y += dy;
            node.out.x += dx;
            node.out.y += dy;
        } else if (dragging.part === "in") {
            node.in.x = pt.x;
            node.in.y = pt.y;
        } else if (dragging.part === "out") {
            node.out.x = pt.x;
            node.out.y = pt.y;
        }
        render();
    });

    svg.addEventListener("pointerup", () => {
        dragging = null;
    });

    closedToggle?.addEventListener("change", () => {
        closed = Boolean(closedToggle.checked);
        render();
    });

    handlesToggle?.addEventListener("change", render);

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = btn.dataset.preset;
            nodes = createPresetNodes(preset);
            closed = preset === "blob";
            if (closedToggle) closedToggle.checked = closed;
            render();
        });
    });

    addNodeBtn?.addEventListener("click", () => {
        const last = nodes[nodes.length - 1] || { x: 100, y: 180 };
        const nx = Math.min(440, last.x + 65);
        const ny = Math.max(40, Math.min(320, last.y + (nodes.length % 2 === 0 ? -50 : 50)));
        nodes.push({
            x: nx,
            y: ny,
            in: { x: nx - 35, y: ny },
            out: { x: nx + 35, y: ny },
        });
        render();
    });

    removeNodeBtn?.addEventListener("click", () => {
        if (nodes.length > 2) {
            nodes.pop();
            render();
        }
    });

    copyBtn?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(pathOutput.value);
            copyBtn.textContent = "Copied!";
            setTimeout(() => {
                copyBtn.textContent = "Copy Path";
            }, 1200);
        } catch {
            copyBtn.textContent = "Select & Copy";
        }
    });

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
import {
    PRESET_CURVES,
    normalizeControlPoints,
    formatCssBezier,
    buildExportSnippets,
} from "./easingMath.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
    }
    return el;
}

function init() {
    const svg = document.getElementById("bezier-svg");
    const fnBadge = document.getElementById("bezier-fn-badge");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const playBtn = document.getElementById("play-preview-btn");
    const ballCustom = document.getElementById("ball-custom");
    const ballLinear = document.getElementById("ball-linear");
    const p1xRange = document.getElementById("p1x-range");
    const p1yRange = document.getElementById("p1y-range");
    const p2xRange = document.getElementById("p2x-range");
    const p2yRange = document.getElementById("p2y-range");
    const p1xVal = document.getElementById("p1x-val");
    const p1yVal = document.getElementById("p1y-val");
    const p2xVal = document.getElementById("p2x-val");
    const p2yVal = document.getElementById("p2y-val");
    const durationRange = document.getElementById("duration-range");
    const durationVal = document.getElementById("duration-val");
    const cssOutput = document.getElementById("css-output");
    const jsOutput = document.getElementById("js-output");
    const copyCssBtn = document.getElementById("copy-css-btn");
    const copyJsBtn = document.getElementById("copy-js-btn");

    if (!svg || !cssOutput || !jsOutput || !ballCustom || !ballLinear) return;

    let state = {
        p1x: PRESET_CURVES.overshoot.p1x,
        p1y: PRESET_CURVES.overshoot.p1y,
        p2x: PRESET_CURVES.overshoot.p2x,
        p2y: PRESET_CURVES.overshoot.p2y,
        durationMs: 700,
    };

    let dragging = null;

    const padX = 50;
    const padTop = 75;
    const gridSize = 220;

    const toSvgX = (x) => padX + x * gridSize;
    const toSvgY = (y) => padTop + (1 - y) * gridSize;
    const fromSvgX = (sx) => (sx - padX) / gridSize;
    const fromSvgY = (sy) => 1 - (sy - padTop) / gridSize;

    function renderGraph() {
        svg.replaceChildren();

        svg.appendChild(
            createSvgEl("rect", {
                x: padX,
                y: padTop,
                width: gridSize,
                height: gridSize,
                fill: "rgba(148,163,184,0.06)",
                stroke: "rgba(148,163,184,0.28)",
                "stroke-width": 1,
            })
        );

        for (let i = 1; i <= 3; i += 1) {
            const f = i / 4;
            svg.appendChild(
                createSvgEl("line", {
                    x1: toSvgX(f),
                    y1: padTop,
                    x2: toSvgX(f),
                    y2: padTop + gridSize,
                    stroke: "rgba(148,163,184,0.14)",
                    "stroke-width": 1,
                })
            );
            svg.appendChild(
                createSvgEl("line", {
                    x1: padX,
                    y1: toSvgY(f),
                    x2: padX + gridSize,
                    y2: toSvgY(f),
                    stroke: "rgba(148,163,184,0.14)",
                    "stroke-width": 1,
                })
            );
        }

        svg.appendChild(
            createSvgEl("line", {
                x1: toSvgX(0),
                y1: toSvgY(0),
                x2: toSvgX(1),
                y2: toSvgY(1),
                stroke: "rgba(148,163,184,0.35)",
                "stroke-width": 1.5,
                "stroke-dasharray": "5 5",
            })
        );

        const sx0 = toSvgX(0);
        const sy0 = toSvgY(0);
        const sx1 = toSvgX(state.p1x);
        const sy1 = toSvgY(state.p1y);
        const sx2 = toSvgX(state.p2x);
        const sy2 = toSvgY(state.p2y);
        const sx3 = toSvgX(1);
        const sy3 = toSvgY(1);

        svg.appendChild(
            createSvgEl("line", {
                x1: sx0,
                y1: sy0,
                x2: sx1,
                y2: sy1,
                stroke: "rgba(244,63,94,0.65)",
                "stroke-width": 1.6,
            })
        );
        svg.appendChild(
            createSvgEl("line", {
                x1: sx3,
                y1: sy3,
                x2: sx2,
                y2: sy2,
                stroke: "rgba(16,185,129,0.65)",
                "stroke-width": 1.6,
            })
        );

        svg.appendChild(
            createSvgEl("path", {
                d: `M ${sx0} ${sy0} C ${sx1} ${sy1}, ${sx2} ${sy2}, ${sx3} ${sy3}`,
                fill: "none",
                stroke: "#38bdf8",
                "stroke-width": 3,
            })
        );

        svg.appendChild(createSvgEl("circle", { cx: sx0, cy: sy0, r: 4, fill: "#f8fafc" }));
        svg.appendChild(createSvgEl("circle", { cx: sx3, cy: sy3, r: 4, fill: "#f8fafc" }));

        const h1 = createSvgEl("circle", {
            cx: sx1,
            cy: sy1,
            r: 9,
            fill: "#f43f5e",
            stroke: "#ffffff",
            "stroke-width": 2,
            class: "handle-circle",
            "data-handle": "p1",
        });
        const h2 = createSvgEl("circle", {
            cx: sx2,
            cy: sy2,
            r: 9,
            fill: "#10b981",
            stroke: "#ffffff",
            "stroke-width": 2,
            class: "handle-circle",
            "data-handle": "p2",
        });

        svg.append(h1, h2);
    }

    function renderUI() {
        const fn = formatCssBezier(state.p1x, state.p1y, state.p2x, state.p2y, 2);
        const snippets = buildExportSnippets(
            state.p1x,
            state.p1y,
            state.p2x,
            state.p2y,
            state.durationMs
        );

        if (fnBadge) fnBadge.textContent = fn;
        if (p1xRange) p1xRange.value = String(state.p1x.toFixed(2));
        if (p1yRange) p1yRange.value = String(state.p1y.toFixed(2));
        if (p2xRange) p2xRange.value = String(state.p2x.toFixed(2));
        if (p2yRange) p2yRange.value = String(state.p2y.toFixed(2));
        if (p1xVal) p1xVal.textContent = state.p1x.toFixed(2);
        if (p1yVal) p1yVal.textContent = state.p1y.toFixed(2);
        if (p2xVal) p2xVal.textContent = state.p2x.toFixed(2);
        if (p2yVal) p2yVal.textContent = state.p2y.toFixed(2);
        if (durationVal) durationVal.textContent = `${state.durationMs} ms`;
        cssOutput.textContent = snippets.css;
        jsOutput.textContent = snippets.js;

        renderGraph();
    }

    function playMotion() {
        const lane = ballCustom.parentElement;
        const distance = Math.max(120, (lane ? lane.clientWidth : 280) - 36);
        const fn = formatCssBezier(state.p1x, state.p1y, state.p2x, state.p2y, 2);

        ballCustom.animate(
            [{ transform: "translateX(0px)" }, { transform: `translateX(${distance}px)` }],
            { duration: state.durationMs, easing: fn, fill: "forwards" }
        );
        ballLinear.animate(
            [{ transform: "translateX(0px)" }, { transform: `translateX(${distance}px)` }],
            { duration: state.durationMs, easing: "linear", fill: "forwards" }
        );
    }

    function pointerToNormalized(e) {
        const rect = svg.getBoundingClientRect();
        const sx = ((e.clientX - rect.left) / rect.width) * 320;
        const sy = ((e.clientY - rect.top) / rect.height) * 340;
        return { x: fromSvgX(sx), y: fromSvgY(sy) };
    }

    svg.addEventListener("pointerdown", (e) => {
        const target = e.target;
        if (target instanceof Element && target.dataset.handle) {
            dragging = target.dataset.handle;
            svg.setPointerCapture?.(e.pointerId);
        }
    });

    svg.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const pt = pointerToNormalized(e);
        if (dragging === "p1") {
            const next = normalizeControlPoints(pt.x, pt.y, state.p2x, state.p2y);
            state.p1x = next.p1x;
            state.p1y = next.p1y;
        } else if (dragging === "p2") {
            const next = normalizeControlPoints(state.p1x, state.p1y, pt.x, pt.y);
            state.p2x = next.p2x;
            state.p2y = next.p2y;
        }
        renderUI();
    });

    svg.addEventListener("pointerup", () => {
        dragging = null;
    });

    [p1xRange, p1yRange, p2xRange, p2yRange].forEach((el) => {
        el?.addEventListener("input", () => {
            state.p1x = Number(p1xRange?.value ?? state.p1x);
            state.p1y = Number(p1yRange?.value ?? state.p1y);
            state.p2x = Number(p2xRange?.value ?? state.p2x);
            state.p2y = Number(p2yRange?.value ?? state.p2y);
            renderUI();
        });
    });

    durationRange?.addEventListener("input", () => {
        state.durationMs = Number(durationRange.value) || 700;
        renderUI();
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_CURVES[btn.dataset.preset];
            if (!preset) return;
            state.p1x = preset.p1x;
            state.p1y = preset.p1y;
            state.p2x = preset.p2x;
            state.p2y = preset.p2y;
            renderUI();
            playMotion();
        });
    });

    playBtn?.addEventListener("click", playMotion);

    async function copyText(text, btn, label) {
        try {
            await navigator.clipboard.writeText(text);
            btn.textContent = "Copied!";
            setTimeout(() => {
                btn.textContent = label;
            }, 1200);
        } catch {
            btn.textContent = "Select & Copy";
        }
    }

    copyCssBtn?.addEventListener("click", () => {
        copyText(cssOutput.textContent || "", copyCssBtn, "Copy CSS");
    });
    copyJsBtn?.addEventListener("click", () => {
        copyText(jsOutput.textContent || "", copyJsBtn, "Copy JS");
    });

    renderUI();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
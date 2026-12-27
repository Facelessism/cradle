import {
    PRESET_SEQUENCES,
    createEmptyTree,
    insertKeyWithSnapshots,
    searchKey,
    rangeScanKeys,
    getTreeMetrics,
    buildTreeLayout,
} from "./btreeEngine.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, String(v));
    }
    return el;
}

function init() {
    const variantSelect = document.getElementById("variant-select");
    const orderSelect = document.getElementById("order-select");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const resetBtn = document.getElementById("reset-btn");
    const insertForm = document.getElementById("insert-form");
    const insertInput = document.getElementById("insert-input");
    const searchForm = document.getElementById("search-form");
    const searchInput = document.getElementById("search-input");
    const rangeForm = document.getElementById("range-form");
    const rangeMin = document.getElementById("range-min");
    const rangeMax = document.getElementById("range-max");
    const prevStepBtn = document.getElementById("prev-step-btn");
    const nextStepBtn = document.getElementById("next-step-btn");
    const stepIndicator = document.getElementById("step-indicator");
    const statusBanner = document.getElementById("status-banner");
    const metricsStrip = document.getElementById("metrics-strip");
    const svg = document.getElementById("btree-svg");

    if (!svg || !variantSelect || !orderSelect || !statusBanner) return;

    let tree = createEmptyTree(Number(orderSelect.value), variantSelect.value);
    let snapshots = [];
    let activeSnapshotIdx = -1;
    let highlightedNodeIds = new Set();
    let highlightedKeySet = new Set();

    function renderTree(targetTree, focusNodeId = null) {
        const layout = buildTreeLayout(targetTree.root);
        svg.setAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`);
        svg.setAttribute("width", String(layout.width));
        svg.setAttribute("height", String(layout.height));
        svg.replaceChildren();

        const defs = createSvgEl("defs");
        const marker = createSvgEl("marker", {
            id: "leaf-arrow",
            viewBox: "0 0 10 10",
            refX: 8,
            refY: 5,
            markerWidth: 6,
            markerHeight: 6,
            orient: "auto-start-reverse",
        });
        marker.appendChild(
            createSvgEl("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: "#10b981" })
        );
        defs.appendChild(marker);
        svg.appendChild(defs);

        for (const edge of layout.edges) {
            svg.appendChild(
                createSvgEl("line", {
                    x1: edge.fromX,
                    y1: edge.fromY,
                    x2: edge.toX,
                    y2: edge.toY,
                    stroke: "rgba(148,163,184,0.45)",
                    "stroke-width": 1.6,
                })
            );
        }

        if (targetTree.variant === "bplus") {
            const byId = new Map(layout.leafChain.map((l) => [l.id, l]));
            for (const leaf of layout.leafChain) {
                if (leaf.nextLeafId !== null && byId.has(leaf.nextLeafId)) {
                    const next = byId.get(leaf.nextLeafId);
                    svg.appendChild(
                        createSvgEl("line", {
                            x1: leaf.x + leaf.width + 1,
                            y1: leaf.y + leaf.height / 2,
                            x2: next.x - 4,
                            y2: next.y + next.height / 2,
                            stroke: "#10b981",
                            "stroke-width": 1.6,
                            "stroke-dasharray": "4 2",
                            "marker-end": "url(#leaf-arrow)",
                        })
                    );
                }
            }
        }

        for (const node of layout.nodes) {
            const isFocused = node.id === focusNodeId || highlightedNodeIds.has(node.id);
            const strokeColor = isFocused
                ? "#38bdf8"
                : node.isLeaf
                    ? "#10b981"
                    : "rgba(148,163,184,0.55)";

            svg.appendChild(
                createSvgEl("rect", {
                    x: node.x,
                    y: node.y,
                    width: node.width,
                    height: node.height,
                    rx: 7,
                    fill: isFocused ? "rgba(56,189,248,0.18)" : "#0f1629",
                    stroke: strokeColor,
                    "stroke-width": isFocused ? 2.2 : 1.4,
                })
            );

            const slotCount = Math.max(1, node.keys.length);
            const cellW = node.width / slotCount;
            node.keys.forEach((k, idx) => {
                if (idx > 0) {
                    svg.appendChild(
                        createSvgEl("line", {
                            x1: node.x + idx * cellW,
                            y1: node.y,
                            x2: node.x + idx * cellW,
                            y2: node.y + node.height,
                            stroke: "rgba(148,163,184,0.28)",
                            "stroke-width": 1,
                        })
                    );
                }

                const isKeyHit = highlightedKeySet.has(k);
                const text = createSvgEl("text", {
                    x: node.x + idx * cellW + cellW / 2,
                    y: node.y + node.height / 2 + 4,
                    fill: isKeyHit ? "#facc15" : "#f8fafc",
                    "font-size": 12,
                    "font-weight": 700,
                    "text-anchor": "middle",
                    "font-family": "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                });
                text.textContent = String(k);
                svg.appendChild(text);
            });

            const idLabel = createSvgEl("text", {
                x: node.x + node.width / 2,
                y: node.y - 5,
                fill: "#64748b",
                "font-size": 9,
                "text-anchor": "middle",
            });
            idLabel.textContent = `${node.isLeaf ? "L" : "I"}#${node.id}`;
            svg.appendChild(idLabel);
        }

        const metrics = getTreeMetrics(targetTree);
        if (metricsStrip) {
            metricsStrip.innerHTML =
                `<span>Height: <strong>${metrics.height}</strong></span>` +
                `<span>Nodes: <strong>${metrics.nodeCount}</strong></span>` +
                `<span>Leaves: <strong>${metrics.leafCount}</strong></span>` +
                `<span>Keys: <strong>${metrics.keyCount}</strong></span>`;
        }
    }

    function syncSnapshotUI() {
        if (stepIndicator) {
            stepIndicator.textContent =
                snapshots.length === 0 ? "0 / 0" : `${activeSnapshotIdx + 1} / ${snapshots.length}`;
        }
        if (prevStepBtn) prevStepBtn.disabled = activeSnapshotIdx <= 0;
        if (nextStepBtn) nextStepBtn.disabled = activeSnapshotIdx >= snapshots.length - 1;
    }

    function resetTree() {
        tree = createEmptyTree(Number(orderSelect.value), variantSelect.value);
        snapshots = [];
        activeSnapshotIdx = -1;
        highlightedNodeIds = new Set();
        highlightedKeySet = new Set();
        statusBanner.textContent = `Initialized empty ${tree.variant === "bplus" ? "B+ Tree" : "B-Tree"
            } (order ${tree.order}, max ${tree.order - 1} keys/node).`;
        syncSnapshotUI();
        renderTree(tree);
    }

    function loadPresetSequence(presetKey) {
        const seq = PRESET_SEQUENCES[presetKey];
        if (!seq) return;
        resetTree();
        const collected = [];
        for (const k of seq) {
            const res = insertKeyWithSnapshots(tree, k);
            tree = res.tree;
            collected.push(...res.snapshots);
        }
        snapshots = collected;
        activeSnapshotIdx = snapshots.length - 1;
        const latest = snapshots[activeSnapshotIdx];
        statusBanner.textContent = latest
            ? `Loaded "${presetKey}" preset (${seq.length} keys): ${latest.description}`
            : "Preset loaded.";
        syncSnapshotUI();
        renderTree(tree, latest?.highlightNodeId ?? null);
    }

    insertForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = Number(insertInput?.value);
        if (!Number.isFinite(val)) return;

        highlightedNodeIds = new Set();
        highlightedKeySet = new Set([val]);
        const res = insertKeyWithSnapshots(tree, val);
        tree = res.tree;
        snapshots = res.snapshots;
        activeSnapshotIdx = snapshots.length - 1;
        const latest = snapshots[activeSnapshotIdx];
        statusBanner.textContent = latest ? latest.description : `Inserted ${val}.`;
        if (insertInput) insertInput.value = "";
        syncSnapshotUI();
        renderTree(tree, latest?.highlightNodeId ?? null);
    });

    searchForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        const val = Number(searchInput?.value);
        if (!Number.isFinite(val)) return;

        const result = searchKey(tree, val);
        highlightedNodeIds = new Set(result.visitedNodeIds);
        highlightedKeySet = result.found ? new Set([val]) : new Set();
        statusBanner.textContent = result.found
            ? `FOUND key ${val} in node #${result.nodeId} (visited: ${result.visitedNodeIds
                .map((id) => `#${id}`)
                .join(" → ")}).`
            : `Key ${val} not found (visited: ${result.visitedNodeIds
                .map((id) => `#${id}`)
                .join(" → ")}).`;
        renderTree(tree, result.nodeId);
    });

    rangeForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        const lo = Number(rangeMin?.value ?? 0);
        const hi = Number(rangeMax?.value ?? 100);
        const scan = rangeScanKeys(tree, lo, hi);
        highlightedNodeIds = new Set(scan.visitedNodeIds);
        highlightedKeySet = new Set(scan.matchedKeys);
        statusBanner.textContent = `Range [${scan.minVal}, ${scan.maxVal}] returned ${scan.matchedKeys.length
            } key(s): [${scan.matchedKeys.join(", ")}] across ${scan.visitedNodeIds.length} node(s).`;
        renderTree(tree, null);
    });

    prevStepBtn?.addEventListener("click", () => {
        if (activeSnapshotIdx <= 0) return;
        activeSnapshotIdx -= 1;
        const snap = snapshots[activeSnapshotIdx];
        highlightedNodeIds = new Set();
        highlightedKeySet = new Set([snap.highlightKey]);
        statusBanner.textContent = `[${snap.action}] ${snap.description}`;
        syncSnapshotUI();
        renderTree(snap.tree, snap.highlightNodeId);
    });

    nextStepBtn?.addEventListener("click", () => {
        if (activeSnapshotIdx >= snapshots.length - 1) return;
        activeSnapshotIdx += 1;
        const snap = snapshots[activeSnapshotIdx];
        highlightedNodeIds = new Set();
        highlightedKeySet = new Set([snap.highlightKey]);
        statusBanner.textContent = `[${snap.action}] ${snap.description}`;
        syncSnapshotUI();
        renderTree(snap.tree, snap.highlightNodeId);
    });

    variantSelect.addEventListener("change", () => loadPresetSequence("sequential"));
    orderSelect.addEventListener("change", () => loadPresetSequence("sequential"));
    resetBtn?.addEventListener("click", resetTree);

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => loadPresetSequence(btn.dataset.preset));
    });

    loadPresetSequence("sequential");
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
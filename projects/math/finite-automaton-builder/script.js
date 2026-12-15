import {
    PRESET_AUTOMATA,
    validateAutomaton,
    simulateAutomaton,
    buildTransitionTable,
    convertNfaToDfa,
} from "./automataEngine.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function parseCsvTokens(raw) {
    return raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
}

function parseTransitionsText(raw) {
    const lines = raw.split(/\r?\n/);
    const list = [];
    for (let i = 0; i < lines.length; i += 1) {
        const trimmed = lines[i].trim();
        if (!trimmed) continue;
        const parts = trimmed.split(",").map((p) => p.trim());
        if (parts.length !== 3 || !parts[0] || !parts[2]) {
            throw new Error(
                `Invalid transition on line ${i + 1} ("${trimmed}"): expected "from, symbol, to".`
            );
        }
        list.push({
            from: parts[0],
            symbol: parts[1],
            to: parts[2],
        });
    }
    return list;
}

function renderStateDiagram(container, automaton, activeStates) {
    container.replaceChildren();
    const width = 560;
    const height = 340;
    const cx = width / 2;
    const cy = height / 2 + 8;
    const count = automaton.states.length;
    const radius = count === 1 ? 0 : Math.min(118, 52 + count * 14);
    const nodeR = count > 6 ? 20 : 24;

    const positions = new Map();
    automaton.states.forEach((state, idx) => {
        const angle = count === 1 ? 0 : -Math.PI / 2 + (2 * Math.PI * idx) / count;
        positions.set(state, {
            x: cx + radius * Math.cos(angle),
            y: cy + radius * Math.sin(angle),
        });
    });

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Finite automaton state diagram");

    const defs = document.createElementNS(SVG_NS, "defs");
    const marker = document.createElementNS(SVG_NS, "marker");
    marker.setAttribute("id", "fa-arrow");
    marker.setAttribute("viewBox", "0 0 10 10");
    marker.setAttribute("refX", "9");
    marker.setAttribute("refY", "5");
    marker.setAttribute("markerWidth", "6");
    marker.setAttribute("markerHeight", "6");
    marker.setAttribute("orient", "auto-start-reverse");
    const arrowPath = document.createElementNS(SVG_NS, "path");
    arrowPath.setAttribute("d", "M 0 1 L 10 5 L 0 9 z");
    arrowPath.setAttribute("fill", "#94a3b8");
    marker.appendChild(arrowPath);
    defs.appendChild(marker);
    svg.appendChild(defs);

    const groupedEdges = new Map();
    for (const tr of automaton.transitions) {
        const key = `${tr.from}\0${tr.to}`;
        if (!groupedEdges.has(key)) {
            groupedEdges.set(key, { from: tr.from, to: tr.to, labels: [] });
        }
        const entry = groupedEdges.get(key);
        if (!entry.labels.includes(tr.symbol)) {
            entry.labels.push(tr.symbol);
        }
    }

    for (const edge of groupedEdges.values()) {
        const p1 = positions.get(edge.from);
        const p2 = positions.get(edge.to);
        if (!p1 || !p2) continue;
        const labelText = edge.labels.join(", ");

        if (edge.from === edge.to) {
            const loopPath = document.createElementNS(SVG_NS, "path");
            const sx = p1.x - 10;
            const sy = p1.y - nodeR + 2;
            const ex = p1.x + 10;
            const ey = p1.y - nodeR + 2;
            loopPath.setAttribute(
                "d",
                `M ${sx} ${sy} C ${p1.x - 24} ${p1.y - nodeR - 42}, ${p1.x + 24} ${p1.y - nodeR - 42
                }, ${ex} ${ey}`
            );
            loopPath.setAttribute("fill", "none");
            loopPath.setAttribute("stroke", "#94a3b8");
            loopPath.setAttribute("stroke-width", "1.6");
            loopPath.setAttribute("marker-end", "url(#fa-arrow)");
            svg.appendChild(loopPath);

            const lbl = document.createElementNS(SVG_NS, "text");
            lbl.setAttribute("x", String(p1.x));
            lbl.setAttribute("y", String(p1.y - nodeR - 34));
            lbl.setAttribute("text-anchor", "middle");
            lbl.setAttribute("fill", "#38bdf8");
            lbl.setAttribute("font-size", "12");
            lbl.setAttribute("font-family", "monospace");
            lbl.textContent = labelText;
            svg.appendChild(lbl);
            continue;
        }

        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const dist = Math.hypot(dx, dy) || 1;
        const ux = dx / dist;
        const uy = dy / dist;

        const hasReverse = groupedEdges.has(`${edge.to}\0${edge.from}`);
        const curveOffset = hasReverse ? 22 : 0;
        const nx = -uy;
        const ny = ux;

        const midX = (p1.x + p2.x) / 2 + nx * curveOffset;
        const midY = (p1.y + p2.y) / 2 + ny * curveOffset;

        const startX = p1.x + ux * nodeR;
        const startY = p1.y + uy * nodeR;
        const endX = p2.x - ux * (nodeR + 2);
        const endY = p2.y - uy * (nodeR + 2);

        const pathEl = document.createElementNS(SVG_NS, "path");
        pathEl.setAttribute(
            "d",
            `M ${startX} ${startY} Q ${midX} ${midY} ${endX} ${endY}`
        );
        pathEl.setAttribute("fill", "none");
        pathEl.setAttribute("stroke", "#94a3b8");
        pathEl.setAttribute("stroke-width", "1.6");
        pathEl.setAttribute("marker-end", "url(#fa-arrow)");
        svg.appendChild(pathEl);

        const textEl = document.createElementNS(SVG_NS, "text");
        textEl.setAttribute("x", String(midX + nx * 10));
        textEl.setAttribute("y", String(midY + ny * 10));
        textEl.setAttribute("text-anchor", "middle");
        textEl.setAttribute("fill", "#38bdf8");
        textEl.setAttribute("font-size", "12");
        textEl.setAttribute("font-family", "monospace");
        textEl.textContent = labelText;
        svg.appendChild(textEl);
    }

    const startPos = positions.get(automaton.startState);
    if (startPos) {
        const startLine = document.createElementNS(SVG_NS, "line");
        startLine.setAttribute("x1", String(startPos.x - nodeR - 28));
        startLine.setAttribute("y1", String(startPos.y));
        startLine.setAttribute("x2", String(startPos.x - nodeR - 2));
        startLine.setAttribute("y2", String(startPos.y));
        startLine.setAttribute("stroke", "#38bdf8");
        startLine.setAttribute("stroke-width", "2");
        startLine.setAttribute("marker-end", "url(#fa-arrow)");
        svg.appendChild(startLine);
    }

    const activeSet = new Set(activeStates);
    const acceptSet = new Set(automaton.acceptStates);

    for (const state of automaton.states) {
        const pos = positions.get(state);
        if (!pos) continue;
        const isActive = activeSet.has(state);
        const isAccept = acceptSet.has(state);

        const circle = document.createElementNS(SVG_NS, "circle");
        circle.setAttribute("cx", String(pos.x));
        circle.setAttribute("cy", String(pos.y));
        circle.setAttribute("r", String(nodeR));
        circle.setAttribute("fill", isActive ? "rgba(56, 189, 248, 0.28)" : "#0f1629");
        circle.setAttribute("stroke", isActive ? "#38bdf8" : "#64748b");
        circle.setAttribute("stroke-width", isActive ? "2.5" : "1.8");
        svg.appendChild(circle);

        if (isAccept) {
            const inner = document.createElementNS(SVG_NS, "circle");
            inner.setAttribute("cx", String(pos.x));
            inner.setAttribute("cy", String(pos.y));
            inner.setAttribute("r", String(nodeR - 5));
            inner.setAttribute("fill", "none");
            inner.setAttribute("stroke", isActive ? "#38bdf8" : "#64748b");
            inner.setAttribute("stroke-width", "1.5");
            svg.appendChild(inner);
        }

        const label = document.createElementNS(SVG_NS, "text");
        label.setAttribute("x", String(pos.x));
        label.setAttribute("y", String(pos.y + 4));
        label.setAttribute("text-anchor", "middle");
        label.setAttribute("fill", "#f8fafc");
        label.setAttribute("font-size", state.length > 6 ? "10" : "12");
        label.setAttribute("font-family", "monospace");
        label.textContent = state;
        svg.appendChild(label);
    }

    container.appendChild(svg);
}

function renderTransitionTable(wrapEl, automaton) {
    wrapEl.replaceChildren();
    const tableData = buildTransitionTable(automaton);
    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");

    const stateTh = document.createElement("th");
    stateTh.textContent = "State";
    headRow.appendChild(stateTh);

    for (const sym of tableData.columns) {
        const th = document.createElement("th");
        th.textContent = `δ(q, ${sym})`;
        headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const row of tableData.rows) {
        const tr = document.createElement("tr");
        const nameTd = document.createElement("td");
        const prefix = `${row.isStart ? "→ " : ""}${row.isAccept ? "* " : ""}`;
        nameTd.textContent = `${prefix}${row.state}`;
        tr.appendChild(nameTd);

        for (const sym of tableData.columns) {
            const td = document.createElement("td");
            const targets = row.cells[sym];
            td.textContent = targets.length > 0 ? `{${targets.join(", ")}}` : "∅";
            tr.appendChild(td);
        }
        tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrapEl.appendChild(table);
}

function init() {
    const statesInput = document.getElementById("states-input");
    const alphabetInput = document.getElementById("alphabet-input");
    const startInput = document.getElementById("start-input");
    const acceptInput = document.getElementById("accept-input");
    const transitionsInput = document.getElementById("transitions-input");
    const statusBanner = document.getElementById("automaton-status");
    const typeBadge = document.getElementById("machine-type-badge");
    const diagramStage = document.getElementById("diagram-stage");
    const tableWrap = document.getElementById("transition-table-wrap");
    const simInput = document.getElementById("sim-input");
    const prevBtn = document.getElementById("step-prev-btn");
    const nextBtn = document.getElementById("step-next-btn");
    const endBtn = document.getElementById("step-end-btn");
    const verdictPill = document.getElementById("sim-verdict");
    const traceList = document.getElementById("trace-list");
    const convertDfaBtn = document.getElementById("convert-dfa-btn");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");

    if (!statesInput || !transitionsInput || !diagramStage || !simInput) return;

    let currentAutomaton = null;
    let currentSimulation = null;
    let traceIndex = 0;

    function loadDefinition(def, sampleStr = null) {
        statesInput.value = def.states.join(", ");
        alphabetInput.value = def.alphabet.join(", ");
        startInput.value = def.startState;
        acceptInput.value = def.acceptStates.join(", ");
        transitionsInput.value = def.transitions
            .map((t) => `${t.from}, ${t.symbol}, ${t.to}`)
            .join("\n");
        if (sampleStr !== null) {
            simInput.value = sampleStr;
        }
        rebuild();
    }

    function renderTraceStep(index) {
        if (!currentAutomaton || !currentSimulation) return;
        const maxIdx = currentSimulation.trace.length - 1;
        traceIndex = Math.max(0, Math.min(maxIdx, index));
        const frame = currentSimulation.trace[traceIndex];

        prevBtn.disabled = traceIndex <= 0;
        nextBtn.disabled = traceIndex >= maxIdx;

        renderStateDiagram(diagramStage, currentAutomaton, frame.activeStates);

        traceList.replaceChildren();
        currentSimulation.trace.forEach((stepItem, idx) => {
            const li = document.createElement("li");
            if (idx === traceIndex) li.classList.add("is-current");
            const label =
                stepItem.step === 0
                    ? `Init ε-closure(q0)`
                    : `Read '${stepItem.symbol}' ("${stepItem.consumedPrefix}")`;
            const stateList =
                stepItem.activeStates.length > 0
                    ? `{${stepItem.activeStates.join(", ")}}`
                    : "∅ (Dead)";
            li.textContent = `${label} → ${stateList}`;
            li.addEventListener("click", () => renderTraceStep(idx));
            traceList.appendChild(li);
        });
    }

    function rebuild() {
        try {
            const validated = validateAutomaton({
                states: parseCsvTokens(statesInput.value),
                alphabet: parseCsvTokens(alphabetInput.value),
                startState: startInput.value,
                acceptStates: parseCsvTokens(acceptInput.value),
                transitions: parseTransitionsText(transitionsInput.value),
            });

            currentAutomaton = validated;
            if (typeBadge) {
                typeBadge.textContent = validated.isDfa
                    ? "DFA"
                    : validated.hasEpsilonTransitions
                        ? "ε-NFA"
                        : "NFA";
            }

            statusBanner.classList.remove("is-error");
            statusBanner.textContent = `Valid ${typeBadge.textContent} — ${validated.states.length} state(s), ${validated.transitions.length} transition(s).`;

            renderTransitionTable(tableWrap, validated);

            currentSimulation = simulateAutomaton(validated, simInput.value);
            verdictPill.classList.remove("is-accepted", "is-rejected");
            if (currentSimulation.accepted) {
                verdictPill.classList.add("is-accepted");
                verdictPill.textContent = `ACCEPTED — Input "${currentSimulation.input}" ends in accepting state(s).`;
            } else {
                verdictPill.classList.add("is-rejected");
                verdictPill.textContent = `REJECTED — Input "${currentSimulation.input}" does not reach an accepting state.`;
            }

            renderTraceStep(currentSimulation.trace.length - 1);
        } catch (err) {
            currentAutomaton = null;
            currentSimulation = null;
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
            diagramStage.replaceChildren();
            tableWrap.replaceChildren();
            traceList.replaceChildren();
            verdictPill.classList.remove("is-accepted", "is-rejected");
            verdictPill.textContent = "Awaiting valid automaton definition.";
        }
    }

    [statesInput, alphabetInput, startInput, acceptInput, transitionsInput, simInput].forEach(
        (el) => el.addEventListener("input", rebuild)
    );

    prevBtn?.addEventListener("click", () => renderTraceStep(traceIndex - 1));
    nextBtn?.addEventListener("click", () => renderTraceStep(traceIndex + 1));
    endBtn?.addEventListener("click", () => {
        if (currentSimulation) {
            renderTraceStep(currentSimulation.trace.length - 1);
        }
    });

    convertDfaBtn?.addEventListener("click", () => {
        if (!currentAutomaton) return;
        const dfa = convertNfaToDfa(currentAutomaton);
        loadDefinition(dfa);
        statusBanner.textContent = `Converted to equivalent DFA via powerset construction (${dfa.states.length} reachable subset state(s)).`;
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_AUTOMATA[btn.dataset.preset];
            if (preset) {
                loadDefinition(preset.definition, preset.sampleInput);
            }
        });
    });

    loadDefinition(
        PRESET_AUTOMATA["ends-with-ab"].definition,
        PRESET_AUTOMATA["ends-with-ab"].sampleInput
    );
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
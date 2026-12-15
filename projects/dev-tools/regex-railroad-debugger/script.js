import {
    parseRegexAst,
    renderRegexRailroadSvg,
    evaluateRegexMatches,
} from "./regexAst.js";

function renderHighlightedText(container, text, matches) {
    container.replaceChildren();
    if (!matches.length) {
        container.textContent = text;
        return;
    }

    let cursor = 0;
    for (const m of matches) {
        if (m.index > cursor) {
            container.appendChild(document.createTextNode(text.slice(cursor, m.index)));
        }
        const mark = document.createElement("mark");
        mark.textContent = text.slice(m.index, m.end) || "∅";
        container.appendChild(mark);
        cursor = m.end;
    }

    if (cursor < text.length) {
        container.appendChild(document.createTextNode(text.slice(cursor)));
    }
}

function renderGroupsSummary(container, captureGroups) {
    container.replaceChildren();
    if (!captureGroups.length) {
        container.textContent = "Capture Groups: None defined in pattern.";
        return;
    }

    const labels = captureGroups.map((g) =>
        g.name ? `#${g.index} <${g.name}>` : `#${g.index}`
    );
    container.textContent = `Capture Groups (${captureGroups.length}): ${labels.join(", ")}`;
}

function renderMatchesList(container, matches, captureGroups) {
    container.replaceChildren();
    if (!matches.length) {
        const empty = document.createElement("div");
        empty.className = "match-card";
        empty.textContent = "No matches found in sample text.";
        container.appendChild(empty);
        return;
    }

    matches.forEach((m, idx) => {
        const card = document.createElement("div");
        card.className = "match-card";

        const header = document.createElement("div");
        header.className = "match-header";
        header.textContent = `Match #${idx + 1} [${m.index}..${m.end}]: "${m.match}"`;
        card.appendChild(header);

        if (captureGroups.length > 0) {
            const detail = document.createElement("div");
            detail.className = "match-groups";
            const parts = captureGroups.map((g, gIdx) => {
                const val = m.groups[gIdx];
                const tag = g.name ? `#${g.index} (${g.name})` : `#${g.index}`;
                return `${tag}: ${val === undefined ? "undefined" : JSON.stringify(val)}`;
            });
            detail.textContent = parts.join(" | ");
            card.appendChild(detail);
        }

        container.appendChild(card);
    });
}

function init() {
    const patternInput = document.getElementById("regex-pattern");
    const flagsInput = document.getElementById("regex-flags");
    const statusBanner = document.getElementById("regex-status");
    const warningsBox = document.getElementById("warnings-box");
    const stageEl = document.getElementById("railroad-stage");
    const copySvgBtn = document.getElementById("copy-svg-btn");
    const testInput = document.getElementById("test-input");
    const highlightedOutput = document.getElementById("highlighted-output");
    const groupsSummary = document.getElementById("groups-summary");
    const matchesList = document.getElementById("matches-list");
    const presetChips = document.querySelectorAll(".chip[data-pattern]");

    if (!patternInput || !flagsInput || !stageEl || !testInput) return;

    let currentSvgMarkup = "";

    function update() {
        const pattern = patternInput.value;
        const flags = flagsInput.value.trim();

        try {
            const ast = parseRegexAst(pattern, flags);
            currentSvgMarkup = renderRegexRailroadSvg(ast);
            stageEl.innerHTML = currentSvgMarkup;

            const matches = evaluateRegexMatches(pattern, flags, testInput.value);

            statusBanner.classList.remove("is-error");
            statusBanner.textContent = `Valid expression — ${matches.length} match(es) found, ${ast.captureGroups.length} capture group(s).`;

            if (ast.warnings.length > 0) {
                warningsBox.hidden = false;
                warningsBox.textContent = ast.warnings.map((w) => w.message).join(" ");
            } else {
                warningsBox.hidden = true;
                warningsBox.textContent = "";
            }

            renderHighlightedText(highlightedOutput, testInput.value, matches);
            renderGroupsSummary(groupsSummary, ast.captureGroups);
            renderMatchesList(matchesList, matches, ast.captureGroups);
        } catch (err) {
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
            warningsBox.hidden = true;
            stageEl.replaceChildren();
            highlightedOutput.textContent = testInput.value;
            groupsSummary.replaceChildren();
            matchesList.replaceChildren();
        }
    }

    patternInput.addEventListener("input", update);
    flagsInput.addEventListener("input", update);
    testInput.addEventListener("input", update);

    presetChips.forEach((chip) => {
        chip.addEventListener("click", () => {
            patternInput.value = chip.dataset.pattern || "";
            flagsInput.value = chip.dataset.flags || "";
            update();
        });
    });

    copySvgBtn?.addEventListener("click", async () => {
        if (currentSvgMarkup && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(currentSvgMarkup);
            const original = copySvgBtn.textContent;
            copySvgBtn.textContent = "Copied!";
            setTimeout(() => {
                copySvgBtn.textContent = original;
            }, 1200);
        }
    });

    update();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
import {
    parseSemver,
    compareSemver,
    resolveRangeCandidates,
} from "./semverEngine.js";

function formatComparatorClause(comparatorList) {
    return comparatorList
        .map((c) => `${c.op}${c.version.canonical}`)
        .join(" ");
}

function init() {
    const rangeInput = document.getElementById("range-input");
    const includePreToggle = document.getElementById("include-pre-toggle");
    const rangeStatus = document.getElementById("range-status");
    const expandedClauses = document.getElementById("expanded-clauses");
    const candidatesInput = document.getElementById("candidates-input");
    const highestBadge = document.getElementById("highest-badge");
    const resultsTableWrap = document.getElementById("results-table-wrap");
    const cmpAInput = document.getElementById("cmp-a-input");
    const cmpBInput = document.getElementById("cmp-b-input");
    const cmpVerdict = document.getElementById("cmp-verdict");
    const cmpDetails = document.getElementById("cmp-details");
    const presetBtns = document.querySelectorAll(".chip[data-range]");

    if (!rangeInput || !candidatesInput || !resultsTableWrap || !cmpVerdict) return;

    function renderRangeEvaluation() {
        try {
            const candidateLines = candidatesInput.value
                .split(/\r?\n/)
                .map((s) => s.trim())
                .filter(Boolean);

            const resolution = resolveRangeCandidates(rangeInput.value, candidateLines, {
                includePrerelease: Boolean(includePreToggle?.checked),
            });

            rangeStatus.classList.remove("is-error");
            rangeStatus.textContent = `Valid range — matched ${resolution.matchCount} of ${candidateLines.length} candidate version(s).`;

            if (highestBadge) {
                highestBadge.textContent = resolution.highestMatch
                    ? `Highest: ${resolution.highestMatch.canonical}`
                    : "Highest: None";
            }

            if (expandedClauses) {
                expandedClauses.replaceChildren();
                resolution.clauses.forEach((clause, idx) => {
                    if (idx > 0) {
                        const orSpan = document.createElement("span");
                        orSpan.textContent = "OR";
                        orSpan.style.fontSize = "0.75rem";
                        orSpan.style.alignSelf = "center";
                        orSpan.style.opacity = "0.7";
                        expandedClauses.appendChild(orSpan);
                    }
                    const pill = document.createElement("span");
                    pill.className = "clause-pill";
                    pill.textContent = formatComparatorClause(clause);
                    expandedClauses.appendChild(pill);
                });
            }

            resultsTableWrap.replaceChildren();
            const table = document.createElement("table");
            const thead = document.createElement("thead");
            const headTr = document.createElement("tr");
            for (const h of ["Candidate", "Status", "Core", "Prerelease / Build"]) {
                const th = document.createElement("th");
                th.textContent = h;
                headTr.appendChild(th);
            }
            thead.appendChild(headTr);
            table.appendChild(thead);

            const tbody = document.createElement("tbody");
            for (const item of resolution.evaluated) {
                const tr = document.createElement("tr");
                if (!item.valid) {
                    tr.className = "is-invalid";
                } else if (item.matched) {
                    tr.className = "is-match";
                    if (
                        resolution.highestMatch &&
                        item.parsed.canonical === resolution.highestMatch.canonical
                    ) {
                        tr.classList.add("is-highest");
                    }
                }

                const candTd = document.createElement("td");
                candTd.textContent = item.raw;

                const statusTd = document.createElement("td");
                statusTd.textContent = !item.valid
                    ? "Invalid"
                    : item.matched
                        ? resolution.highestMatch &&
                            item.parsed.canonical === resolution.highestMatch.canonical
                            ? "Match (Max)"
                            : "Match"
                        : "Excluded";

                const coreTd = document.createElement("td");
                coreTd.textContent = item.valid ? item.parsed.core : "—";

                const metaTd = document.createElement("td");
                if (!item.valid) {
                    metaTd.textContent = item.error;
                } else {
                    const pre =
                        item.parsed.prerelease.length > 0
                            ? `-${item.parsed.prerelease.join(".")}`
                            : "none";
                    const bld =
                        item.parsed.build.length > 0 ? `+${item.parsed.build.join(".")}` : "";
                    metaTd.textContent = `${pre}${bld}`;
                }

                tr.append(candTd, statusTd, coreTd, metaTd);
                tbody.appendChild(tr);
            }
            table.appendChild(tbody);
            resultsTableWrap.appendChild(table);
        } catch (err) {
            rangeStatus.classList.add("is-error");
            rangeStatus.textContent = err.message;
            if (expandedClauses) expandedClauses.replaceChildren();
            if (highestBadge) highestBadge.textContent = "Highest: —";
            resultsTableWrap.replaceChildren();
        }
    }

    function renderComparison() {
        if (!cmpAInput || !cmpBInput || !cmpDetails) return;
        try {
            const a = parseSemver(cmpAInput.value);
            const b = parseSemver(cmpBInput.value);
            const cmp = compareSemver(a, b);

            cmpVerdict.classList.remove("is-error");
            if (cmp < 0) {
                cmpVerdict.textContent = `${a.canonical}  <  ${b.canonical}  (return -1)`;
            } else if (cmp > 0) {
                cmpVerdict.textContent = `${a.canonical}  >  ${b.canonical}  (return +1)`;
            } else {
                cmpVerdict.textContent = `${a.canonical}  ==  ${b.canonical}  (return 0 — build metadata ignored)`;
            }

            cmpDetails.replaceChildren();
            const rows = [
                ["Version A Core", a.core],
                ["Version A Prerelease", a.prerelease.length ? a.prerelease.join(".") : "(stable)"],
                ["Version B Core", b.core],
                ["Version B Prerelease", b.prerelease.length ? b.prerelease.join(".") : "(stable)"],
                [
                    "Build Metadata Rule",
                    a.build.length || b.build.length
                        ? "Ignored for SemVer 2.0.0 precedence"
                        : "None present",
                ],
            ];
            for (const [k, v] of rows) {
                const row = document.createElement("div");
                row.className = "metric-row";
                const dt = document.createElement("dt");
                dt.textContent = k;
                const dd = document.createElement("dd");
                dd.textContent = v;
                row.append(dt, dd);
                cmpDetails.appendChild(row);
            }
        } catch (err) {
            cmpVerdict.classList.add("is-error");
            cmpVerdict.textContent = err.message;
            cmpDetails.replaceChildren();
        }
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            rangeInput.value = btn.dataset.range || "";
            renderRangeEvaluation();
        });
    });

    rangeInput.addEventListener("input", renderRangeEvaluation);
    includePreToggle?.addEventListener("change", renderRangeEvaluation);
    candidatesInput.addEventListener("input", renderRangeEvaluation);
    cmpAInput?.addEventListener("input", renderComparison);
    cmpBInput?.addEventListener("input", renderComparison);

    renderRangeEvaluation();
    renderComparison();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
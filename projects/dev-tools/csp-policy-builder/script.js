import {
    DIRECTIVE_CATALOG,
    PRESET_POLICIES,
    parseCspHeader,
    serializeCspHeader,
    buildCspMetaTag,
    deduplicateSources,
    auditCspPolicy,
} from "./cspEngine.js";

const RISKY_TOKENS = new Set(["'unsafe-inline'", "'unsafe-eval'", "*", "data:"]);

function init() {
    const rawCspInput = document.getElementById("raw-csp-input");
    const parseStatus = document.getElementById("parse-status");
    const scoreBadge = document.getElementById("score-badge");
    const newDirSelect = document.getElementById("new-dir-select");
    const newSourceInput = document.getElementById("new-source-input");
    const addDirBtn = document.getElementById("add-dir-btn");
    const dedupeBtn = document.getElementById("dedupe-btn");
    const directivesList = document.getElementById("directives-list");
    const auditSummary = document.getElementById("audit-summary");
    const findingsList = document.getElementById("findings-list");
    const headerOutput = document.getElementById("header-output");
    const metaOutput = document.getElementById("meta-output");
    const copyHeaderBtn = document.getElementById("copy-header-btn");
    const copyMetaBtn = document.getElementById("copy-meta-btn");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");

    if (!rawCspInput || !directivesList || !findingsList || !newDirSelect) return;

    let directives = [];

    for (const item of DIRECTIVE_CATALOG) {
        const opt = document.createElement("option");
        opt.value = item.name;
        opt.textContent = item.name;
        newDirSelect.appendChild(opt);
    }

    function renderDirectivesAndAudit(syncRaw = false) {
        const headerString = serializeCspHeader(directives);
        if (syncRaw) {
            rawCspInput.value = headerString;
        }

        if (headerOutput) {
            headerOutput.textContent = headerString
                ? `Content-Security-Policy: ${headerString}`
                : "(empty policy)";
        }
        if (metaOutput) {
            metaOutput.textContent = headerString ? buildCspMetaTag(headerString) : "(empty policy)";
        }

        const audit = auditCspPolicy(directives);
        if (scoreBadge) {
            scoreBadge.textContent = `Score: ${audit.score}/100 (${audit.grade})`;
            scoreBadge.className = "badge";
            if (audit.score < 60) scoreBadge.classList.add("is-danger");
            else if (audit.score < 85) scoreBadge.classList.add("is-warn");
        }

        if (auditSummary) {
            auditSummary.textContent = `High: ${audit.counts.high} • Medium: ${audit.counts.medium} • Low: ${audit.counts.low}`;
        }

        findingsList.replaceChildren();
        if (audit.findings.length === 0) {
            const okItem = document.createElement("div");
            okItem.className = "finding-item sev-ok";
            okItem.textContent = "No common CSP risks detected. Policy follows strict best practices.";
            findingsList.appendChild(okItem);
        } else {
            for (const f of audit.findings) {
                const div = document.createElement("div");
                div.className = `finding-item sev-${f.severity}`;
                div.textContent = `[${f.severity.toUpperCase()}] (${f.directive}) ${f.message}`;
                findingsList.appendChild(div);
            }
        }

        directivesList.replaceChildren();
        for (let i = 0; i < directives.length; i += 1) {
            const entry = directives[i];
            const row = document.createElement("div");
            row.className = "dir-row";

            const head = document.createElement("div");
            head.className = "dir-row-head";
            const nameSpan = document.createElement("span");
            nameSpan.className = "dir-name";
            nameSpan.textContent = entry.name;

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "del-dir-btn";
            delBtn.textContent = "Remove";
            delBtn.addEventListener("click", () => {
                directives.splice(i, 1);
                renderDirectivesAndAudit(true);
            });

            head.append(nameSpan, delBtn);

            const tokensWrap = document.createElement("div");
            tokensWrap.className = "tokens-wrap";
            if (entry.sources.length === 0) {
                const flagPill = document.createElement("span");
                flagPill.className = "token-pill";
                flagPill.textContent = "(flag directive)";
                tokensWrap.appendChild(flagPill);
            } else {
                entry.sources.forEach((tok, tokIdx) => {
                    const pill = document.createElement("span");
                    pill.className = `token-pill${RISKY_TOKENS.has(tok.toLowerCase()) ? " is-risky" : ""}`;
                    const label = document.createElement("span");
                    label.textContent = tok;
                    const xBtn = document.createElement("button");
                    xBtn.type = "button";
                    xBtn.textContent = "×";
                    xBtn.setAttribute("aria-label", `Remove ${tok} from ${entry.name}`);
                    xBtn.addEventListener("click", () => {
                        entry.sources.splice(tokIdx, 1);
                        if (entry.sources.length === 0) {
                            directives.splice(i, 1);
                        }
                        renderDirectivesAndAudit(true);
                    });
                    pill.append(label, xBtn);
                    tokensWrap.appendChild(pill);
                });
            }

            row.append(head, tokensWrap);
            directivesList.appendChild(row);
        }
    }

    function parseFromInput() {
        try {
            const parsed = parseCspHeader(rawCspInput.value);
            directives = parsed.directives;
            parseStatus.classList.remove("is-error");
            parseStatus.textContent =
                parsed.duplicatesRemoved > 0
                    ? `Parsed ${directives.length} directive(s); deduplicated ${parsed.duplicatesRemoved} repeated source token(s).`
                    : `Parsed ${directives.length} directive(s).`;
            renderDirectivesAndAudit(false);
        } catch (err) {
            parseStatus.classList.add("is-error");
            parseStatus.textContent = err.message;
        }
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_POLICIES[btn.dataset.preset];
            if (!preset) return;
            rawCspInput.value = preset.header;
            parseFromInput();
        });
    });

    rawCspInput.addEventListener("input", parseFromInput);

    addDirBtn?.addEventListener("click", () => {
        const dirName = newDirSelect.value;
        const rawSources = (newSourceInput?.value || "").trim().split(/\s+/).filter(Boolean);
        const existing = directives.find((d) => d.name === dirName);
        if (existing) {
            existing.sources = deduplicateSources([...existing.sources, ...rawSources]);
        } else {
            directives.push({
                name: dirName,
                sources: deduplicateSources(rawSources),
            });
        }
        if (newSourceInput) newSourceInput.value = "";
        renderDirectivesAndAudit(true);
    });

    dedupeBtn?.addEventListener("click", () => {
        parseFromInput();
        renderDirectivesAndAudit(true);
    });

    async function copyText(text, btn, originalLabel) {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            btn.textContent = "Copied!";
            setTimeout(() => {
                btn.textContent = originalLabel;
            }, 1200);
        } catch {
            btn.textContent = "Select & Copy";
        }
    }

    copyHeaderBtn?.addEventListener("click", () => {
        copyText(headerOutput?.textContent || "", copyHeaderBtn, "Copy Header");
    });

    copyMetaBtn?.addEventListener("click", () => {
        copyText(metaOutput?.textContent || "", copyMetaBtn, "Copy Meta");
    });

    rawCspInput.value = PRESET_POLICIES.strict.header;
    parseFromInput();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
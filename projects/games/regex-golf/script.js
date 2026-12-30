import { REGEX_GOLF_LEVELS, evaluateLevelAttempt } from "./levels.js";

function init() {
    const levelTabs = document.getElementById("level-tabs");
    const levelTitle = document.getElementById("level-title");
    const levelDesc = document.getElementById("level-desc");
    const parBadge = document.getElementById("par-badge");
    const lenBadge = document.getElementById("len-badge");
    const scoreBadge = document.getElementById("score-badge");
    const patternInput = document.getElementById("pattern-input");
    const flagsInput = document.getElementById("flags-input");
    const hintBtn = document.getElementById("hint-btn");
    const hintBox = document.getElementById("hint-box");
    const statusBanner = document.getElementById("status-banner");
    const matchCount = document.getElementById("match-count");
    const rejectCount = document.getElementById("reject-count");
    const mustMatchList = document.getElementById("must-match-list");
    const mustNotMatchList = document.getElementById("must-not-match-list");

    if (!levelTabs || !patternInput || !flagsInput || !mustMatchList || !mustNotMatchList) {
        return;
    }

    let activeIndex = 0;
    const solvedLevels = new Set();

    function renderTabs() {
        levelTabs.replaceChildren();
        REGEX_GOLF_LEVELS.forEach((lvl, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "level-tab";
            if (idx === activeIndex) btn.classList.add("is-active");
            if (solvedLevels.has(lvl.id)) btn.classList.add("is-solved");
            btn.textContent = `L${lvl.id}`;
            btn.title = lvl.title;
            btn.setAttribute("role", "tab");
            btn.setAttribute("aria-selected", String(idx === activeIndex));
            btn.addEventListener("click", () => selectLevel(idx));
            levelTabs.appendChild(btn);
        });
    }

    function renderList(container, results) {
        container.replaceChildren();
        for (const r of results) {
            const li = document.createElement("li");
            li.className = `case-item ${r.passed ? "is-pass" : "is-fail"}`;
            const text = document.createElement("span");
            text.textContent = r.text;
            const tag = document.createElement("span");
            tag.className = "case-tag";
            tag.textContent = r.passed ? "Pass" : "Fail";
            li.append(text, tag);
            container.appendChild(li);
        }
    }

    function evaluateAndRender() {
        const level = REGEX_GOLF_LEVELS[activeIndex];
        const pattern = patternInput.value;
        const flags = flagsInput.value;
        const result = evaluateLevelAttempt(level, pattern, flags);

        if (parBadge) parBadge.textContent = `Par: ${level.par}`;
        if (lenBadge) lenBadge.textContent = `Length: ${result.length}`;
        if (scoreBadge) scoreBadge.textContent = `Score: ${result.score}`;

        renderList(mustMatchList, result.matchedResults);
        renderList(mustNotMatchList, result.rejectedResults);

        const passedM = result.matchedResults.filter((r) => r.passed).length;
        const passedR = result.rejectedResults.filter((r) => r.passed).length;
        if (matchCount) matchCount.textContent = `${passedM} / ${level.mustMatch.length}`;
        if (rejectCount) rejectCount.textContent = `${passedR} / ${level.mustNotMatch.length}`;

        statusBanner.classList.remove("is-solved", "is-error");
        if (!result.valid) {
            if (pattern.length > 0) statusBanner.classList.add("is-error");
            statusBanner.textContent = result.error;
        } else if (result.solved) {
            solvedLevels.add(level.id);
            statusBanner.classList.add("is-solved");
            statusBanner.textContent = result.underPar
                ? `Under Par! Solved "${level.title}" in ${result.length} chars (par ${level.par}).`
                : `Solved "${level.title}" in ${result.length} chars! Try trimming to par (${level.par}).`;
            renderTabs();
        } else {
            statusBanner.textContent = `${result.passedCount} / ${result.totalCount} test strings passing. Keep refining your pattern.`;
        }
    }

    function selectLevel(index) {
        activeIndex = index;
        const level = REGEX_GOLF_LEVELS[index];
        if (levelTitle) levelTitle.textContent = `Level ${level.id}: ${level.title}`;
        if (levelDesc) levelDesc.textContent = level.description;
        if (hintBox) {
            hintBox.hidden = true;
            hintBox.textContent = `Hint: ${level.hint}`;
        }
        patternInput.value = "";
        flagsInput.value = level.flags || "";
        renderTabs();
        evaluateAndRender();
    }

    hintBtn?.addEventListener("click", () => {
        if (!hintBox) return;
        hintBox.hidden = !hintBox.hidden;
    });

    patternInput.addEventListener("input", evaluateAndRender);
    flagsInput.addEventListener("input", evaluateAndRender);

    selectLevel(0);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
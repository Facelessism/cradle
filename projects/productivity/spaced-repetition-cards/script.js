import {
    createScopedDeckStore,
    createCardRecord,
    calculateSm2NextState,
    previewRatingIntervals,
    getDueReviewQueue,
    computeDeckStatistics,
    parseImportedDeckJson,
} from "./sm2Scheduler.js";

function init() {
    const store = createScopedDeckStore();
    let state = store.load();
    let activeCardId = null;
    let answerRevealed = false;
    let forceStudyAhead = false;

    const statDue = document.getElementById("stat-due");
    const statTotal = document.getElementById("stat-total");
    const statMastered = document.getElementById("stat-mastered");
    const statEase = document.getElementById("stat-ease");
    const deckSelect = document.getElementById("deck-select");
    const cardMetaBadge = document.getElementById("card-meta-badge");
    const studyAheadBtn = document.getElementById("study-ahead-btn");
    const cardDeckTag = document.getElementById("card-deck-tag");
    const cardFrontText = document.getElementById("card-front-text");
    const cardAnswerBox = document.getElementById("card-answer-box");
    const cardBackText = document.getElementById("card-back-text");
    const revealBtn = document.getElementById("reveal-btn");
    const ratingButtonsWrap = document.getElementById("rating-buttons");
    const rateBtns = document.querySelectorAll(".rate-btn[data-rating]");

    const addCardForm = document.getElementById("add-card-form");
    const newDeckInput = document.getElementById("new-deck-input");
    const newFrontInput = document.getElementById("new-front-input");
    const newBackInput = document.getElementById("new-back-input");
    const exportDeckBtn = document.getElementById("export-deck-btn");
    const importDeckBtn = document.getElementById("import-deck-btn");
    const importFileInput = document.getElementById("import-file-input");
    const ioStatus = document.getElementById("io-status");
    const deckCardsList = document.getElementById("deck-cards-list");

    if (!deckSelect || !cardFrontText || !revealBtn || !ratingButtonsWrap) return;

    function resolveCurrentCard(nowMs = Date.now()) {
        const dueQueue = getDueReviewQueue(state.cards, {
            nowMs,
            deck: state.selectedDeck,
        });

        if (dueQueue.length > 0) {
            forceStudyAhead = false;
            const existing = dueQueue.find((c) => c.id === activeCardId);
            return existing || dueQueue[0];
        }

        if (forceStudyAhead) {
            const filtered = state.cards
                .filter((c) => state.selectedDeck === "ALL" || c.deck === state.selectedDeck)
                .slice()
                .sort((a, b) => a.dueAt - b.dueAt);
            return filtered[0] || null;
        }

        return null;
    }

    function render() {
        const now = Date.now();
        const stats = computeDeckStatistics(state.cards, now);

        if (statDue) statDue.textContent = String(stats.dueCards);
        if (statTotal) statTotal.textContent = String(stats.totalCards);
        if (statMastered) statMastered.textContent = String(stats.masteredCards);
        if (statEase) statEase.textContent = stats.averageEase.toFixed(2);

        deckSelect.replaceChildren();
        const allOpt = document.createElement("option");
        allOpt.value = "ALL";
        allOpt.textContent = `All Decks (${stats.totalCards})`;
        deckSelect.appendChild(allOpt);
        for (const dName of stats.decks) {
            const opt = document.createElement("option");
            opt.value = dName;
            opt.textContent = dName;
            deckSelect.appendChild(opt);
        }
        if (!stats.decks.includes(state.selectedDeck) && state.selectedDeck !== "ALL") {
            state.selectedDeck = "ALL";
        }
        deckSelect.value = state.selectedDeck;

        const currentCard = resolveCurrentCard(now);
        activeCardId = currentCard ? currentCard.id : null;

        if (!currentCard) {
            if (cardMetaBadge) cardMetaBadge.textContent = "Queue Clear";
            if (cardDeckTag) cardDeckTag.textContent = "All Caught Up";
            cardFrontText.textContent =
                state.cards.length === 0
                    ? "Your deck is empty. Add a flashcard on the right to start practicing."
                    : "All due cards in this deck have been reviewed! Click 'Review Next Scheduled' to study ahead.";
            if (cardAnswerBox) cardAnswerBox.hidden = true;
            revealBtn.hidden = true;
            ratingButtonsWrap.hidden = true;
        } else {
            if (cardMetaBadge) {
                cardMetaBadge.textContent = `EF ${currentCard.easeFactor.toFixed(2)} • ${currentCard.intervalDays}d`;
            }
            if (cardDeckTag) cardDeckTag.textContent = currentCard.deck;
            cardFrontText.textContent = currentCard.front;
            if (cardBackText) cardBackText.textContent = currentCard.back;

            if (cardAnswerBox) cardAnswerBox.hidden = !answerRevealed;
            revealBtn.hidden = answerRevealed;
            ratingButtonsWrap.hidden = !answerRevealed;

            if (answerRevealed) {
                const previews = previewRatingIntervals(currentCard, now);
                for (const key of ["again", "hard", "good", "easy"]) {
                    const span = document.getElementById(`prev-${key}`);
                    if (span) span.textContent = `${previews[key]}d`;
                }
            }
        }

        if (deckCardsList) {
            deckCardsList.replaceChildren();
            const visibleCards = state.cards.filter(
                (c) => state.selectedDeck === "ALL" || c.deck === state.selectedDeck
            );
            for (const card of visibleCards) {
                const row = document.createElement("div");
                row.className = "deck-item";

                const titleSpan = document.createElement("span");
                titleSpan.className = "deck-item-title";
                titleSpan.textContent = `[${card.deck}] ${card.front}`;

                const delBtn = document.createElement("button");
                delBtn.type = "button";
                delBtn.className = "del-card-btn";
                delBtn.textContent = "×";
                delBtn.setAttribute("aria-label", `Delete card ${card.front}`);
                delBtn.addEventListener("click", () => {
                    state.cards = state.cards.filter((c) => c.id !== card.id);
                    if (activeCardId === card.id) {
                        activeCardId = null;
                        answerRevealed = false;
                    }
                    store.save(state);
                    render();
                });

                row.append(titleSpan, delBtn);
                deckCardsList.appendChild(row);
            }
        }
    }

    revealBtn.addEventListener("click", () => {
        if (!activeCardId) return;
        answerRevealed = true;
        render();
    });

    rateBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            if (!activeCardId) return;
            const idx = state.cards.findIndex((c) => c.id === activeCardId);
            if (idx === -1) return;

            const updated = calculateSm2NextState(
                state.cards[idx],
                btn.dataset.rating,
                Date.now()
            );
            state.cards[idx] = updated;
            answerRevealed = false;
            activeCardId = null;
            forceStudyAhead = false;
            store.save(state);
            render();
        });
    });

    deckSelect.addEventListener("change", () => {
        state.selectedDeck = deckSelect.value;
        activeCardId = null;
        answerRevealed = false;
        forceStudyAhead = false;
        store.save(state);
        render();
    });

    studyAheadBtn?.addEventListener("click", () => {
        forceStudyAhead = true;
        answerRevealed = false;
        render();
    });

    addCardForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        try {
            const created = createCardRecord({
                deck: newDeckInput?.value,
                front: newFrontInput?.value,
                back: newBackInput?.value,
            });
            state.cards.unshift(created);
            store.save(state);
            if (newFrontInput) newFrontInput.value = "";
            if (newBackInput) newBackInput.value = "";
            if (ioStatus) ioStatus.textContent = `Added card to "${created.deck}".`;
            render();
        } catch (err) {
            if (ioStatus) ioStatus.textContent = err.message;
        }
    });

    exportDeckBtn?.addEventListener("click", () => {
        const payload = JSON.stringify({ cards: state.cards }, null, 2);
        const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "cradle-sm2-flashcards.json";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    importDeckBtn?.addEventListener("click", () => importFileInput?.click());

    importFileInput?.addEventListener("change", async () => {
        const file = importFileInput.files?.[0];
        if (!file) return;
        try {
            const raw = await file.text();
            const importedCards = parseImportedDeckJson(raw);
            state.cards = importedCards;
            activeCardId = null;
            answerRevealed = false;
            store.save(state);
            if (ioStatus) {
                ioStatus.textContent = `Imported ${importedCards.length} flashcard(s).`;
            }
            render();
        } catch (err) {
            if (ioStatus) ioStatus.textContent = `Import failed: ${err.message}`;
        } finally {
            importFileInput.value = "";
        }
    });

    window.addEventListener("keydown", (e) => {
        if (
            e.target instanceof HTMLInputElement ||
            e.target instanceof HTMLTextAreaElement ||
            e.target instanceof HTMLSelectElement
        ) {
            return;
        }
        if (e.code === "Space" && !answerRevealed && activeCardId) {
            e.preventDefault();
            revealBtn.click();
        } else if (answerRevealed && ["1", "2", "3", "4"].includes(e.key)) {
            e.preventDefault();
            const map = ["again", "hard", "good", "easy"];
            const btn = ratingButtonsWrap.querySelector(`[data-rating="${map[Number(e.key) - 1]}"]`);
            btn?.click();
        }
    });

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
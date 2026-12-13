export const STORAGE_NAMESPACE = "cradle:spaced-repetition-cards";
export const DECK_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;

export const MIN_EASE_FACTOR = 1.3;
export const DEFAULT_EASE_FACTOR = 2.5;
export const DAY_MS = 24 * 60 * 60 * 1000;

export const REVIEW_RATINGS = Object.freeze({
    again: { id: "again", label: "Again", quality: 1, hint: "Reset interval" },
    hard: { id: "hard", label: "Hard", quality: 3, hint: "Shorter step" },
    good: { id: "good", label: "Good", quality: 4, hint: "Standard SM-2" },
    easy: { id: "easy", label: "Easy", quality: 5, hint: "Boost ease" },
});

export const STARTER_CARDS = Object.freeze([
    {
        id: "card-sm2-ease",
        deck: "Computer Science",
        front: "What is the minimum floor value for the Ease Factor (EF) in the SuperMemo-2 algorithm?",
        back: "1.3 — clamping EF >= 1.3 prevents interval collapse on difficult items.",
    },
    {
        id: "card-http-idempotent",
        deck: "Web Systems",
        front: "Which HTTP request methods are defined as both safe and idempotent in RFC 9110?",
        back: "GET, HEAD, OPTIONS, and TRACE (PUT and DELETE are idempotent, not safe).",
    },
    {
        id: "card-big-o-heap",
        deck: "Algorithms",
        front: "What is the worst-case time complexity of building a binary heap in-place from N elements?",
        back: "O(N) using bottom-up Floyd heapify (sift-down from floor(N/2) - 1 to 0).",
    },
    {
        id: "card-css-stacking",
        deck: "Frontend Engineering",
        front: "Name three CSS properties that establish a new stacking context without z-index.",
        back: "opacity < 1, transform != none, and filter != none (also isolation: isolate).",
    },
]);

function resolveQualityScore(ratingInput) {
    if (typeof ratingInput === "string") {
        const key = ratingInput.trim().toLowerCase();
        if (Object.prototype.hasOwnProperty.call(REVIEW_RATINGS, key)) {
            return REVIEW_RATINGS[key].quality;
        }
    }
    const num = Number(ratingInput);
    if (Number.isInteger(num) && num >= 0 && num <= 5) {
        return num;
    }
    throw new RangeError(
        `Invalid SM-2 review rating "${String(ratingInput)}": expected "again"|"hard"|"good"|"easy" or integer 0..5.`
    );
}

export function createCardRecord(input, nowMs = Date.now()) {
    if (!input || typeof input !== "object") {
        throw new TypeError("Card definition must be an object.");
    }
    const front = String(input.front || "").trim();
    const back = String(input.back || "").trim();
    if (!front || !back) {
        throw new Error("Flashcard front and back text cannot be empty.");
    }

    const deck = String(input.deck || "General").trim() || "General";
    const repetitions = Math.max(0, Math.floor(Number(input.repetitions ?? 0)));
    const intervalDays = Math.max(0, Number(input.intervalDays ?? 0));
    const rawEase = Number(input.easeFactor ?? DEFAULT_EASE_FACTOR);
    const easeFactor = Number.isFinite(rawEase)
        ? Math.max(MIN_EASE_FACTOR, Math.round(rawEase * 1000) / 1000)
        : DEFAULT_EASE_FACTOR;

    const dueAt =
        typeof input.dueAt === "number" && Number.isFinite(input.dueAt)
            ? input.dueAt
            : nowMs;

    return {
        id:
            typeof input.id === "string" && input.id.trim()
                ? input.id.trim()
                : `card-${nowMs.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        deck,
        front,
        back,
        repetitions,
        intervalDays,
        easeFactor,
        dueAt,
        lastReviewedAt:
            typeof input.lastReviewedAt === "number" ? input.lastReviewedAt : null,
        lapses: Math.max(0, Math.floor(Number(input.lapses ?? 0))),
    };
}

export function calculateSm2NextState(card, ratingInput, nowMs = Date.now()) {
    const normalized = createCardRecord(card, nowMs);
    const quality = resolveQualityScore(ratingInput);

    const qDelta = 5 - quality;
    const rawNextEase =
        normalized.easeFactor + (0.1 - qDelta * (0.08 + qDelta * 0.02));
    const nextEaseFactor = Math.max(
        MIN_EASE_FACTOR,
        Math.round(rawNextEase * 1000) / 1000
    );

    let nextRepetitions;
    let nextIntervalDays;
    let nextLapses = normalized.lapses;

    if (quality < 3) {
        nextRepetitions = 0;
        nextIntervalDays = 1;
        nextLapses += 1;
    } else {
        nextRepetitions = normalized.repetitions + 1;
        if (nextRepetitions === 1) {
            nextIntervalDays = 1;
        } else if (nextRepetitions === 2) {
            nextIntervalDays = 6;
        } else {
            nextIntervalDays = Math.max(
                1,
                Math.round(normalized.intervalDays * nextEaseFactor)
            );
        }

        if (quality === 3 && nextRepetitions > 1) {
            nextIntervalDays = Math.max(1, Math.round(nextIntervalDays * 0.8));
        } else if (quality === 5) {
            nextIntervalDays = Math.max(nextIntervalDays + 1, Math.round(nextIntervalDays * 1.3));
        }
    }

    return {
        ...normalized,
        repetitions: nextRepetitions,
        intervalDays: nextIntervalDays,
        easeFactor: nextEaseFactor,
        dueAt: nowMs + nextIntervalDays * DAY_MS,
        lastReviewedAt: nowMs,
        lapses: nextLapses,
    };
}

export function previewRatingIntervals(card, nowMs = Date.now()) {
    const previews = {};
    for (const key of Object.keys(REVIEW_RATINGS)) {
        const projected = calculateSm2NextState(card, key, nowMs);
        previews[key] = projected.intervalDays;
    }
    return previews;
}

export function getDueReviewQueue(cards, options = {}) {
    if (!Array.isArray(cards)) {
        throw new TypeError("Cards collection must be an array.");
    }
    const nowMs = Number(options.nowMs ?? Date.now());
    const deckFilter =
        typeof options.deck === "string" && options.deck !== "ALL"
            ? options.deck.trim()
            : null;

    return cards
        .filter((card) => {
            if (deckFilter && card.deck !== deckFilter) return false;
            return card.dueAt <= nowMs;
        })
        .slice()
        .sort((a, b) => {
            if (a.dueAt !== b.dueAt) return a.dueAt - b.dueAt;
            if (a.repetitions !== b.repetitions) return a.repetitions - b.repetitions;
            return a.id.localeCompare(b.id);
        });
}

export function computeDeckStatistics(cards, nowMs = Date.now()) {
    const list = Array.isArray(cards) ? cards : [];
    let dueCount = 0;
    let newCount = 0;
    let masteredCount = 0;
    let easeSum = 0;
    const decks = new Set();

    for (const card of list) {
        decks.add(card.deck);
        easeSum += card.easeFactor;
        if (card.dueAt <= nowMs) dueCount += 1;
        if (card.repetitions === 0 && card.lastReviewedAt === null) newCount += 1;
        if (card.intervalDays >= 21) masteredCount += 1;
    }

    return {
        totalCards: list.length,
        dueCards: dueCount,
        newCards: newCount,
        masteredCards: masteredCount,
        averageEase:
            list.length > 0
                ? Math.round((easeSum / list.length) * 100) / 100
                : DEFAULT_EASE_FACTOR,
        decks: [...decks].sort(),
    };
}

export function parseImportedDeckJson(jsonText, nowMs = Date.now()) {
    const parsed = JSON.parse(jsonText);
    const rawItems = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.cards)
            ? parsed.cards
            : null;

    if (!rawItems) {
        throw new Error('Imported JSON must be an array of cards or an object with a "cards" array.');
    }

    return rawItems.map((item) => createCardRecord(item, nowMs));
}

export function createScopedDeckStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function buildDefaultState() {
        const now = Date.now();
        return {
            version: SCHEMA_VERSION,
            selectedDeck: "ALL",
            cards: STARTER_CARDS.map((seed) => createCardRecord(seed, now)),
        };
    }

    function save(state) {
        const serialized = JSON.stringify(state);
        memoryFallback = serialized;
        try {
            storage?.setItem(DECK_STORAGE_KEY, serialized);
        } catch {
            // Fall back to in-memory copy when storage is restricted
        }
        return state;
    }

    function load() {
        try {
            const raw = storage?.getItem(DECK_STORAGE_KEY) ?? memoryFallback;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (
                    parsed &&
                    parsed.version === SCHEMA_VERSION &&
                    Array.isArray(parsed.cards)
                ) {
                    parsed.cards = parsed.cards.map((c) => createCardRecord(c));
                    return parsed;
                }
            }
        } catch {
            // Fall through to default starter deck
        }

        const fresh = buildDefaultState();
        save(fresh);
        return fresh;
    }

    return {
        storageKey: DECK_STORAGE_KEY,
        load,
        save,
    };
}
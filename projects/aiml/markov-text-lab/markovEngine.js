export const VALID_MODES = new Set(["word", "char"]);

export function createSeededRng(seed = 42) {
    let state = (Number(seed) >>> 0) || 1;
    return function nextRandom() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function tokenizeCorpus(text, mode = "word") {
    if (typeof text !== "string" || !text.trim()) {
        return [];
    }
    const safeMode = VALID_MODES.has(mode) ? mode : "word";
    if (safeMode === "char") {
        return Array.from(text.replace(/\r\n/g, "\n"));
    }
    const matches = text.match(/[A-Za-z0-9'’-]+|[.,!?;:\n]/g);
    return matches ? matches.map((t) => (t === "\n" ? "\\n" : t)) : [];
}

export function formatTokensToText(tokens, mode = "word") {
    if (!Array.isArray(tokens) || tokens.length === 0) {
        return "";
    }
    if (mode === "char") {
        return tokens.join("");
    }

    let out = "";
    for (let i = 0; i < tokens.length; i += 1) {
        const tok = tokens[i];
        if (tok === "\\n") {
            out += "\n";
            continue;
        }
        const isPunct = /^[.,!?;:]$/.test(tok);
        if (i > 0 && !isPunct && tokens[i - 1] !== "\\n") {
            out += " ";
        }
        out += tok;
    }
    return out;
}

export function buildMarkovModel(text, options = {}) {
    const mode = VALID_MODES.has(options.mode) ? options.mode : "word";
    const order = Math.max(1, Math.min(5, Math.floor(Number(options.order ?? 2))));
    const tokens = tokenizeCorpus(text, mode);

    if (tokens.length <= order) {
        throw new RangeError(
            `Corpus too short (${tokens.length} tokens) for Markov order ${order}. Need at least ${order + 1} tokens.`
        );
    }

    const transitionCounts = new Map();
    const stateTotals = new Map();
    const statesList = [];
    const stateSeparator = mode === "char" ? "" : " ";

    for (let i = 0; i < tokens.length - order; i += 1) {
        const stateKey = tokens.slice(i, i + order).join(stateSeparator);
        const nextToken = tokens[i + order];

        if (!transitionCounts.has(stateKey)) {
            transitionCounts.set(stateKey, new Map());
            stateTotals.set(stateKey, 0);
            statesList.push(stateKey);
        }

        const row = transitionCounts.get(stateKey);
        row.set(nextToken, (row.get(nextToken) || 0) + 1);
        stateTotals.set(stateKey, stateTotals.get(stateKey) + 1);
    }

    const transitionTable = new Map();
    for (const stateKey of statesList) {
        const rowCounts = transitionCounts.get(stateKey);
        const total = stateTotals.get(stateKey);
        const entries = [...rowCounts.entries()]
            .map(([token, count]) => ({
                token,
                count,
                probability: count / total,
            }))
            .sort((a, b) =>
                b.probability !== a.probability
                    ? b.probability - a.probability
                    : a.token.localeCompare(b.token)
            );

        transitionTable.set(stateKey, {
            stateKey,
            totalCount: total,
            transitions: entries,
        });
    }

    return {
        mode,
        order,
        tokenCount: tokens.length,
        stateCount: statesList.length,
        states: statesList,
        stateSeparator,
        initialStateTokens: tokens.slice(0, order),
        transitionTable,
    };
}

export function getNormalizedRow(model, stateKey) {
    const row = model.transitionTable.get(stateKey);
    if (!row) return null;
    const probSum = row.transitions.reduce((acc, item) => acc + item.probability, 0);
    return {
        stateKey,
        totalCount: row.totalCount,
        probabilitySum: probSum,
        transitions: row.transitions.slice(),
    };
}

function sampleFromRow(row, rng) {
    const target = rng();
    let cumulative = 0;
    for (const entry of row.transitions) {
        cumulative += entry.probability;
        if (target <= cumulative) {
            return entry;
        }
    }
    return row.transitions[row.transitions.length - 1];
}

export function generateMarkovSequence(model, options = {}) {
    const length = Math.max(1, Math.min(300, Math.floor(Number(options.length ?? 40))));
    const seed = Number(options.seed ?? 42);
    const rng = createSeededRng(seed);

    let startKey =
        typeof options.startState === "string" && model.transitionTable.has(options.startState)
            ? options.startState
            : null;

    if (!startKey) {
        const startIndex = Math.floor(rng() * model.states.length);
        startKey = model.states[startIndex];
    }

    const currentWindow =
        model.mode === "char"
            ? Array.from(startKey)
            : startKey.split(model.stateSeparator);

    const emittedTokens = [...currentWindow];
    const trace = [];

    for (let step = 0; step < length; step += 1) {
        const key = currentWindow.join(model.stateSeparator);
        const row = model.transitionTable.get(key);
        if (!row || row.transitions.length === 0) {
            break;
        }

        const chosen = sampleFromRow(row, rng);
        emittedTokens.push(chosen.token);
        trace.push({
            step: step + 1,
            fromState: key,
            chosenToken: chosen.token,
            probability: chosen.probability,
            alternatives: row.transitions.length,
        });

        currentWindow.shift();
        currentWindow.push(chosen.token);
    }

    return {
        seed,
        mode: model.mode,
        order: model.order,
        startState: startKey,
        tokens: emittedTokens,
        text: formatTokensToText(emittedTokens, model.mode),
        trace,
    };
}

export const PRESET_CORPORA = Object.freeze({
    engineering: {
        name: "Systems Engineering Notes",
        mode: "word",
        order: 2,
        text: [
            "Simple systems scale smoothly when every module owns one clear contract.",
            "Every module writes pure functions before wiring DOM events or canvas loops.",
            "Pure functions stay easy to test, easy to cache, and easy to reason about.",
            "When state transitions remain deterministic, debugging reproduces every bug on the first run.",
            "Small zero-dependency tools load quickly, work offline, and never break on external CDN changes.",
        ].join(" "),
    },
    prose: {
        name: "Maritime Weather Log",
        mode: "word",
        order: 1,
        text: [
            "The morning tide turned cold along the outer harbor wall.",
            "Cold mist drifted over the harbor bell while distant gulls circled the pier.",
            "The pier lamps dimmed as the morning wind shifted toward the outer reef.",
            "Along the reef, steady swells met the cold tide under a pale winter sky.",
        ].join(" "),
    },
    syllables: {
        name: "Character-Level Patterning",
        mode: "char",
        order: 3,
        text: "abracadabra alacazam cadabra abacus balancing cadence cascade caramel",
    },
});
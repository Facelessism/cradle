export const EPSILON = "ε";

const EPSILON_ALIASES = new Set(["", "ε", "eps", "epsilon", "λ", "lambda"]);

export function isEpsilonSymbol(symbol) {
    if (symbol === null || symbol === undefined) return true;
    return EPSILON_ALIASES.has(String(symbol).trim());
}

export function normalizeSymbol(symbol) {
    return isEpsilonSymbol(symbol) ? EPSILON : String(symbol).trim();
}

export function validateAutomaton(definition) {
    if (!definition || typeof definition !== "object") {
        throw new TypeError("Automaton definition must be an object.");
    }

    const states = Array.isArray(definition.states)
        ? [...new Set(definition.states.map((s) => String(s).trim()).filter(Boolean))]
        : [];
    if (states.length === 0) {
        throw new Error("Automaton must define at least one state.");
    }

    const stateSet = new Set(states);
    const startState = String(definition.startState || "").trim();
    if (!stateSet.has(startState)) {
        throw new Error(`Start state "${startState}" is not in the state set.`);
    }

    const acceptStates = Array.isArray(definition.acceptStates)
        ? [...new Set(definition.acceptStates.map((s) => String(s).trim()).filter(Boolean))]
        : [];
    for (const acc of acceptStates) {
        if (!stateSet.has(acc)) {
            throw new Error(`Accept state "${acc}" is not in the state set.`);
        }
    }

    const alphabetSet = new Set(
        Array.isArray(definition.alphabet)
            ? definition.alphabet
                .map((sym) => normalizeSymbol(sym))
                .filter((sym) => sym !== EPSILON)
            : []
    );

    const transitions = [];
    if (Array.isArray(definition.transitions)) {
        for (const tr of definition.transitions) {
            if (!tr || typeof tr !== "object") continue;
            const from = String(tr.from || "").trim();
            const to = String(tr.to || "").trim();
            const symbol = normalizeSymbol(tr.symbol);

            if (!stateSet.has(from)) {
                throw new Error(`Transition references unknown source state "${from}".`);
            }
            if (!stateSet.has(to)) {
                throw new Error(`Transition references unknown target state "${to}".`);
            }
            if (symbol !== EPSILON) {
                alphabetSet.add(symbol);
            }
            transitions.push({ from, symbol, to });
        }
    }

    const alphabet = [...alphabetSet].sort();
    const hasEpsilonTransitions = transitions.some((t) => t.symbol === EPSILON);
    const seenPairs = new Set();
    let hasNondeterminism = hasEpsilonTransitions;

    for (const tr of transitions) {
        const key = `${tr.from}\0${tr.symbol}`;
        if (seenPairs.has(key)) {
            hasNondeterminism = true;
        }
        seenPairs.add(key);
    }

    return {
        states,
        alphabet,
        startState,
        acceptStates,
        transitions,
        isDfa: !hasNondeterminism,
        hasEpsilonTransitions,
    };
}

export function computeEpsilonClosure(automaton, seedStates) {
    const normalized = validateAutomaton(automaton);
    const seeds = Array.isArray(seedStates) ? seedStates : [seedStates];
    const closure = new Set();
    const stack = [];

    for (const state of seeds) {
        const clean = String(state).trim();
        if (normalized.states.includes(clean) && !closure.has(clean)) {
            closure.add(clean);
            stack.push(clean);
        }
    }

    while (stack.length > 0) {
        const current = stack.pop();
        for (const tr of normalized.transitions) {
            if (tr.from === current && tr.symbol === EPSILON && !closure.has(tr.to)) {
                closure.add(tr.to);
                stack.push(tr.to);
            }
        }
    }

    return [...closure].sort();
}

export function stepNfa(automaton, currentStates, inputSymbol) {
    const normalized = validateAutomaton(automaton);
    const symbol = normalizeSymbol(inputSymbol);
    if (symbol === EPSILON) {
        return computeEpsilonClosure(normalized, currentStates);
    }

    const reached = new Set();
    for (const state of currentStates) {
        for (const tr of normalized.transitions) {
            if (tr.from === state && tr.symbol === symbol) {
                reached.add(tr.to);
            }
        }
    }

    return computeEpsilonClosure(normalized, [...reached]);
}

export function simulateAutomaton(automaton, inputSymbols) {
    const normalized = validateAutomaton(automaton);
    const tokens = Array.isArray(inputSymbols)
        ? inputSymbols.map((s) => String(s))
        : String(inputSymbols ?? "").split("");

    const acceptSet = new Set(normalized.acceptStates);
    let activeStates = computeEpsilonClosure(normalized, [normalized.startState]);

    const trace = [
        {
            step: 0,
            symbol: null,
            consumedPrefix: "",
            activeStates: activeStates.slice(),
            hasAcceptingState: activeStates.some((s) => acceptSet.has(s)),
            dead: activeStates.length === 0,
        },
    ];

    for (let i = 0; i < tokens.length; i += 1) {
        const sym = tokens[i];
        if (!normalized.alphabet.includes(sym)) {
            throw new Error(
                `Input symbol "${sym}" at index ${i} is not in the automaton alphabet {${normalized.alphabet.join(", ")}}.`
            );
        }

        activeStates = stepNfa(normalized, activeStates, sym);
        trace.push({
            step: i + 1,
            symbol: sym,
            consumedPrefix: tokens.slice(0, i + 1).join(""),
            activeStates: activeStates.slice(),
            hasAcceptingState: activeStates.some((s) => acceptSet.has(s)),
            dead: activeStates.length === 0,
        });
    }

    const finalStates = trace[trace.length - 1].activeStates;
    const accepted = finalStates.some((s) => acceptSet.has(s));

    return {
        accepted,
        input: tokens.join(""),
        finalStates,
        trace,
    };
}

export function buildTransitionTable(automaton) {
    const normalized = validateAutomaton(automaton);
    const columns = normalized.hasEpsilonTransitions
        ? [...normalized.alphabet, EPSILON]
        : [...normalized.alphabet];
    const acceptSet = new Set(normalized.acceptStates);

    const rows = normalized.states.map((state) => {
        const cells = {};
        for (const sym of columns) {
            const targets = normalized.transitions
                .filter((t) => t.from === state && t.symbol === sym)
                .map((t) => t.to);
            cells[sym] = [...new Set(targets)].sort();
        }

        return {
            state,
            isStart: state === normalized.startState,
            isAccept: acceptSet.has(state),
            cells,
        };
    });

    return {
        columns,
        rows,
    };
}

export function convertNfaToDfa(nfaDefinition) {
    const nfa = validateAutomaton(nfaDefinition);
    const nfaAcceptSet = new Set(nfa.acceptStates);

    const subsetKey = (statesArr) =>
        statesArr.length === 0 ? "∅" : `{${statesArr.join(",")}}`;

    const startSubset = computeEpsilonClosure(nfa, [nfa.startState]);
    const startName = subsetKey(startSubset);

    const queue = [startSubset];
    const visited = new Map([[startName, startSubset]]);
    const dfaTransitions = [];
    const dfaAcceptStates = [];

    while (queue.length > 0) {
        const currentSubset = queue.shift();
        const fromName = subsetKey(currentSubset);

        if (currentSubset.some((s) => nfaAcceptSet.has(s))) {
            dfaAcceptStates.push(fromName);
        }

        for (const sym of nfa.alphabet) {
            const nextSubset = stepNfa(nfa, currentSubset, sym);
            const toName = subsetKey(nextSubset);

            if (!visited.has(toName)) {
                visited.set(toName, nextSubset);
                queue.push(nextSubset);
            }

            dfaTransitions.push({
                from: fromName,
                symbol: sym,
                to: toName,
            });
        }
    }

    return validateAutomaton({
        states: [...visited.keys()],
        alphabet: nfa.alphabet,
        startState: startName,
        acceptStates: dfaAcceptStates,
        transitions: dfaTransitions,
    });
}

export const PRESET_AUTOMATA = Object.freeze({
    "ends-with-ab": {
        name: "NFA: Strings Ending in 'ab'",
        definition: {
            states: ["q0", "q1", "q2"],
            alphabet: ["a", "b"],
            startState: "q0",
            acceptStates: ["q2"],
            transitions: [
                { from: "q0", symbol: "a", to: "q0" },
                { from: "q0", symbol: "b", to: "q0" },
                { from: "q0", symbol: "a", to: "q1" },
                { from: "q1", symbol: "b", to: "q2" },
            ],
        },
        sampleInput: "baab",
    },
    "epsilon-union": {
        name: "ε-NFA: (a)* ∪ (b)+",
        definition: {
            states: ["q0", "q1", "q2", "q3"],
            alphabet: ["a", "b"],
            startState: "q0",
            acceptStates: ["q1", "q3"],
            transitions: [
                { from: "q0", symbol: "ε", to: "q1" },
                { from: "q0", symbol: "ε", to: "q2" },
                { from: "q1", symbol: "a", to: "q1" },
                { from: "q2", symbol: "b", to: "q3" },
                { from: "q3", symbol: "b", to: "q3" },
            ],
        },
        sampleInput: "bbb",
    },
    "even-zeros": {
        name: "DFA: Even Number of 0s",
        definition: {
            states: ["S_even", "S_odd"],
            alphabet: ["0", "1"],
            startState: "S_even",
            acceptStates: ["S_even"],
            transitions: [
                { from: "S_even", symbol: "0", to: "S_odd" },
                { from: "S_even", symbol: "1", to: "S_even" },
                { from: "S_odd", symbol: "0", to: "S_even" },
                { from: "S_odd", symbol: "1", to: "S_odd" },
            ],
        },
        sampleInput: "10110",
    },
});
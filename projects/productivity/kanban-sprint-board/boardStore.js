export const STORAGE_NAMESPACE = "cradle:kanban-sprint-board";
export const BOARD_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;

export const VALID_PRIORITIES = new Set(["low", "medium", "high", "critical"]);

export function createDefaultBoard() {
    return {
        version: SCHEMA_VERSION,
        title: "Sprint 24 — Core Delivery",
        columns: [
            {
                id: "col-backlog",
                title: "Backlog",
                wipLimit: 0,
                cards: [
                    {
                        id: "card-101",
                        title: "Audit keyboard focus rings across modal dialogs",
                        description: "Verify WCAG 2.2 AA contrast on interactive controls.",
                        priority: "medium",
                        tag: "a11y",
                        createdAt: "2026-12-01T09:00:00.000Z",
                    },
                    {
                        id: "card-102",
                        title: "Optimize Service Worker runtime cache eviction",
                        description: "Cap cached assets to 50 entries with LRU pruning.",
                        priority: "low",
                        tag: "pwa",
                        createdAt: "2026-12-01T10:30:00.000Z",
                    },
                ],
            },
            {
                id: "col-in-progress",
                title: "In Progress",
                wipLimit: 2,
                cards: [
                    {
                        id: "card-103",
                        title: "Implement scoped storage backup export",
                        description: "Support deterministic JSON export and schema validation.",
                        priority: "high",
                        tag: "storage",
                        createdAt: "2026-12-02T11:15:00.000Z",
                    },
                ],
            },
            {
                id: "col-review",
                title: "Review",
                wipLimit: 2,
                cards: [
                    {
                        id: "card-104",
                        title: "Verify zero-dependency CI test suite",
                        description: "Ensure node:test runs cleanly without network access.",
                        priority: "critical",
                        tag: "ci",
                        createdAt: "2026-12-02T14:20:00.000Z",
                    },
                ],
            },
            {
                id: "col-done",
                title: "Done",
                wipLimit: 0,
                cards: [
                    {
                        id: "card-105",
                        title: "Scaffold mini-project layout & theme tokens",
                        description: "Integrate shared theme toggle and Back to Home link.",
                        priority: "medium",
                        tag: "ui",
                        createdAt: "2026-12-01T08:00:00.000Z",
                    },
                ],
            },
        ],
    };
}

function cloneBoard(board) {
    return JSON.parse(JSON.stringify(board));
}

function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function validateBoardSchema(candidate) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
        throw new Error("Invalid board JSON: root value must be an object.");
    }

    if (candidate.version !== SCHEMA_VERSION) {
        throw new Error(
            `Unsupported board schema version "${String(candidate.version)}": expected ${SCHEMA_VERSION}.`
        );
    }

    if (typeof candidate.title !== "string" || !candidate.title.trim()) {
        throw new Error("Invalid board JSON: 'title' must be a non-empty string.");
    }

    if (!Array.isArray(candidate.columns) || candidate.columns.length === 0) {
        throw new Error("Invalid board JSON: 'columns' must be a non-empty array.");
    }

    const seenColumnIds = new Set();
    const seenCardIds = new Set();

    const normalizedColumns = candidate.columns.map((col, colIdx) => {
        if (!col || typeof col !== "object" || Array.isArray(col)) {
            throw new Error(`Invalid column at index ${colIdx}: expected an object.`);
        }
        if (typeof col.id !== "string" || !col.id.trim()) {
            throw new Error(`Invalid column at index ${colIdx}: missing 'id'.`);
        }
        if (seenColumnIds.has(col.id)) {
            throw new Error(`Duplicate column id "${col.id}" in board JSON.`);
        }
        seenColumnIds.add(col.id);

        if (typeof col.title !== "string" || !col.title.trim()) {
            throw new Error(`Invalid column "${col.id}": 'title' must be a non-empty string.`);
        }

        const wipLimit = col.wipLimit ?? 0;
        if (!Number.isInteger(wipLimit) || wipLimit < 0) {
            throw new RangeError(
                `Invalid wipLimit (${String(wipLimit)}) on column "${col.id}": expected a non-negative integer.`
            );
        }

        if (!Array.isArray(col.cards)) {
            throw new Error(`Invalid column "${col.id}": 'cards' must be an array.`);
        }

        const normalizedCards = col.cards.map((card, cardIdx) => {
            if (!card || typeof card !== "object" || Array.isArray(card)) {
                throw new Error(
                    `Invalid card at index ${cardIdx} in column "${col.id}": expected an object.`
                );
            }
            if (typeof card.id !== "string" || !card.id.trim()) {
                throw new Error(`Invalid card in column "${col.id}": missing 'id'.`);
            }
            if (seenCardIds.has(card.id)) {
                throw new Error(`Duplicate card id "${card.id}" in board JSON.`);
            }
            seenCardIds.add(card.id);

            if (typeof card.title !== "string" || !card.title.trim()) {
                throw new Error(`Invalid card "${card.id}": 'title' must be a non-empty string.`);
            }

            const priority = typeof card.priority === "string" ? card.priority.toLowerCase() : "medium";
            if (!VALID_PRIORITIES.has(priority)) {
                throw new Error(
                    `Invalid priority "${card.priority}" on card "${card.id}". Allowed: low, medium, high, critical.`
                );
            }

            return {
                id: card.id.trim(),
                title: card.title.trim(),
                description: typeof card.description === "string" ? card.description.trim() : "",
                priority,
                tag: typeof card.tag === "string" ? card.tag.trim() : "",
                createdAt:
                    typeof card.createdAt === "string" && card.createdAt
                        ? card.createdAt
                        : new Date().toISOString(),
            };
        });

        return {
            id: col.id.trim(),
            title: col.title.trim(),
            wipLimit,
            cards: normalizedCards,
        };
    });

    return {
        version: SCHEMA_VERSION,
        title: candidate.title.trim(),
        columns: normalizedColumns,
    };
}

export function getColumnWipStatus(column) {
    const count = column.cards.length;
    const limit = column.wipLimit || 0;
    if (limit <= 0) {
        return {
            count,
            limit: 0,
            hasLimit: false,
            isAtLimit: false,
            isExceeded: false,
            warning: null,
        };
    }

    const isExceeded = count > limit;
    const isAtLimit = count === limit;
    let warning = null;
    if (isExceeded) {
        warning = `WIP limit exceeded (${count}/${limit}) in "${column.title}".`;
    } else if (isAtLimit) {
        warning = `WIP limit reached (${count}/${limit}) in "${column.title}".`;
    }

    return {
        count,
        limit,
        hasLimit: true,
        isAtLimit,
        isExceeded,
        warning,
    };
}

export function getBoardWipWarnings(board) {
    const warnings = [];
    for (const col of board.columns) {
        const status = getColumnWipStatus(col);
        if (status.isExceeded) {
            warnings.push({
                columnId: col.id,
                columnTitle: col.title,
                count: status.count,
                limit: status.limit,
                message: status.warning,
            });
        }
    }
    return warnings;
}

export function addCard(board, columnId, input) {
    if (!input || typeof input.title !== "string" || !input.title.trim()) {
        throw new Error("Card title is required.");
    }

    const next = cloneBoard(board);
    const col = next.columns.find((c) => c.id === columnId);
    if (!col) {
        throw new Error(`Target column "${columnId}" not found.`);
    }

    const priority =
        typeof input.priority === "string" ? input.priority.toLowerCase() : "medium";
    if (!VALID_PRIORITIES.has(priority)) {
        throw new Error(`Invalid priority "${input.priority}".`);
    }

    const newCard = {
        id: input.id || generateId("card"),
        title: input.title.trim(),
        description: typeof input.description === "string" ? input.description.trim() : "",
        priority,
        tag: typeof input.tag === "string" ? input.tag.trim() : "",
        createdAt: new Date().toISOString(),
    };

    col.cards.push(newCard);
    return {
        board: next,
        card: newCard,
        wipStatus: getColumnWipStatus(col),
    };
}

export function deleteCard(board, cardId) {
    const next = cloneBoard(board);
    for (const col of next.columns) {
        const idx = col.cards.findIndex((c) => c.id === cardId);
        if (idx !== -1) {
            col.cards.splice(idx, 1);
            return next;
        }
    }
    throw new Error(`Card "${cardId}" not found.`);
}

export function moveCardToColumn(board, cardId, targetColumnId, targetIndex = null) {
    const next = cloneBoard(board);
    let extractedCard = null;

    for (const col of next.columns) {
        const idx = col.cards.findIndex((c) => c.id === cardId);
        if (idx !== -1) {
            [extractedCard] = col.cards.splice(idx, 1);
            break;
        }
    }

    if (!extractedCard) {
        throw new Error(`Card "${cardId}" not found.`);
    }

    const targetCol = next.columns.find((c) => c.id === targetColumnId);
    if (!targetCol) {
        throw new Error(`Target column "${targetColumnId}" not found.`);
    }

    const insertAt =
        typeof targetIndex === "number" && Number.isInteger(targetIndex)
            ? Math.max(0, Math.min(targetCol.cards.length, targetIndex))
            : targetCol.cards.length;

    targetCol.cards.splice(insertAt, 0, extractedCard);

    return {
        board: next,
        card: extractedCard,
        targetColumnId: targetCol.id,
        wipStatus: getColumnWipStatus(targetCol),
    };
}

export function moveCardByOffset(board, cardId, columnDelta, rowDelta = 0) {
    const colIndex = board.columns.findIndex((c) =>
        c.cards.some((card) => card.id === cardId)
    );
    if (colIndex === -1) {
        throw new Error(`Card "${cardId}" not found.`);
    }

    const currentCol = board.columns[colIndex];
    const cardIndex = currentCol.cards.findIndex((c) => c.id === cardId);
    const nextColIndex = Math.max(
        0,
        Math.min(board.columns.length - 1, colIndex + columnDelta)
    );
    const targetCol = board.columns[nextColIndex];

    if (nextColIndex === colIndex) {
        const nextRowIndex = Math.max(
            0,
            Math.min(currentCol.cards.length - 1, cardIndex + rowDelta)
        );
        return moveCardToColumn(board, cardId, targetCol.id, nextRowIndex);
    }

    const targetRowIndex = Math.min(targetCol.cards.length, cardIndex);
    return moveCardToColumn(board, cardId, targetCol.id, targetRowIndex);
}

export function updateColumnWipLimit(board, columnId, wipLimit) {
    if (!Number.isInteger(wipLimit) || wipLimit < 0) {
        throw new RangeError("WIP limit must be a non-negative integer.");
    }
    const next = cloneBoard(board);
    const col = next.columns.find((c) => c.id === columnId);
    if (!col) {
        throw new Error(`Column "${columnId}" not found.`);
    }
    col.wipLimit = wipLimit;
    return {
        board: next,
        wipStatus: getColumnWipStatus(col),
    };
}

export function serializeBoardJson(board) {
    const validated = validateBoardSchema(board);
    return JSON.stringify(validated, null, 2);
}

export function parseBoardJson(jsonString) {
    if (typeof jsonString !== "string" || !jsonString.trim()) {
        throw new Error("Board JSON string cannot be empty.");
    }
    let parsed;
    try {
        parsed = JSON.parse(jsonString);
    } catch (err) {
        throw new Error(`Malformed JSON syntax: ${err.message}`);
    }
    return validateBoardSchema(parsed);
}

export function createScopedBoardStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function load() {
        try {
            const raw = storage?.getItem(BOARD_STORAGE_KEY);
            if (raw) {
                return parseBoardJson(raw);
            }
        } catch {
            if (memoryFallback) {
                return cloneBoard(memoryFallback);
            }
        }
        const fresh = createDefaultBoard();
        save(fresh);
        return fresh;
    }

    function save(board) {
        const validated = validateBoardSchema(board);
        memoryFallback = cloneBoard(validated);
        try {
            storage?.setItem(BOARD_STORAGE_KEY, JSON.stringify(validated));
        } catch {
            // Fall back to in-memory copy when storage is restricted or full
        }
        return validated;
    }

    function reset() {
        const fresh = createDefaultBoard();
        return save(fresh);
    }

    return {
        storageKey: BOARD_STORAGE_KEY,
        load,
        save,
        reset,
    };
}
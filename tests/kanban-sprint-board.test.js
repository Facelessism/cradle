import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    BOARD_STORAGE_KEY,
    createDefaultBoard,
    addCard,
    deleteCard,
    moveCardToColumn,
    moveCardByOffset,
    updateColumnWipLimit,
    getColumnWipStatus,
    getBoardWipWarnings,
    serializeBoardJson,
    parseBoardJson,
    createScopedBoardStore,
} from "../projects/productivity/kanban-sprint-board/boardStore.js";

describe("Kanban Sprint Board — boardStore.js", () => {
    it("creates cards cleanly without mutating the previous board state", () => {
        const initial = createDefaultBoard();
        const backlogBefore = initial.columns[0].cards.length;

        const { board: updated, card } = addCard(initial, "col-backlog", {
            title: "Implement dark mode contrast check",
            description: "Verify muted text tokens.",
            priority: "high",
            tag: "design",
        });

        assert.equal(initial.columns[0].cards.length, backlogBefore);
        assert.equal(updated.columns[0].cards.length, backlogBefore + 1);
        assert.equal(card.title, "Implement dark mode contrast check");
        assert.equal(card.priority, "high");
        assert.equal(card.tag, "design");

        assert.throws(() => addCard(initial, "col-backlog", { title: "   " }), /title is required/i);
        assert.throws(
            () => addCard(initial, "col-missing", { title: "Valid title" }),
            /not found/i
        );
    });

    it("supports direct column transitions and keyboard offset movements", () => {
        const initial = createDefaultBoard();

        // Move card-101 from col-backlog (index 0) to col-in-progress (index 1)
        const moved = moveCardToColumn(initial, "card-101", "col-in-progress", 0);
        assert.equal(moved.board.columns[0].cards.some((c) => c.id === "card-101"), false);
        assert.equal(moved.board.columns[1].cards[0].id, "card-101");

        // Keyboard ArrowRight offset (+1 column) -> col-review (index 2)
        const rightStep = moveCardByOffset(moved.board, "card-101", 1, 0);
        assert.equal(rightStep.targetColumnId, "col-review");
        assert.equal(rightStep.board.columns[2].cards[0].id, "card-101");

        // Keyboard ArrowDown offset (+1 row within col-review)
        const downStep = moveCardByOffset(rightStep.board, "card-101", 0, 1);
        assert.equal(downStep.board.columns[2].cards[1].id, "card-101");

        // Delete card
        const afterDelete = deleteCard(downStep.board, "card-101");
        assert.equal(afterDelete.columns[2].cards.some((c) => c.id === "card-101"), false);
    });

    it("detects and reports WIP limit reached and exceeded warnings", () => {
        let board = createDefaultBoard();
        // col-in-progress starts with 1 card and wipLimit = 2
        const statusInitial = getColumnWipStatus(board.columns[1]);
        assert.equal(statusInitial.isAtLimit, false);
        assert.equal(statusInitial.isExceeded, false);
        assert.equal(getBoardWipWarnings(board).length, 0);

        // Add 2nd card -> reaches WIP limit (2/2)
        board = addCard(board, "col-in-progress", { title: "Second active task" }).board;
        const statusAtLimit = getColumnWipStatus(board.columns[1]);
        assert.equal(statusAtLimit.isAtLimit, true);
        assert.equal(statusAtLimit.isExceeded, false);
        assert.match(statusAtLimit.warning, /WIP limit reached \(2\/2\)/i);

        // Add 3rd card -> exceeds WIP limit (3/2)
        board = addCard(board, "col-in-progress", { title: "Third overflow task" }).board;
        const statusExceeded = getColumnWipStatus(board.columns[1]);
        assert.equal(statusExceeded.isExceeded, true);
        assert.match(statusExceeded.warning, /WIP limit exceeded \(3\/2\)/i);

        const warnings = getBoardWipWarnings(board);
        assert.equal(warnings.length, 1);
        assert.equal(warnings[0].columnId, "col-in-progress");

        // Raising WIP limit to 3 clears the exceeded warning
        const raised = updateColumnWipLimit(board, "col-in-progress", 3);
        assert.equal(raised.wipStatus.isExceeded, false);
    });

    it("serializes and validates board JSON schema while rejecting malformed payloads", () => {
        const initial = createDefaultBoard();
        const json = serializeBoardJson(initial);
        const restored = parseBoardJson(json);
        assert.deepEqual(restored, initial);

        assert.throws(() => parseBoardJson("{bad-json"), /Malformed JSON/i);
        assert.throws(
            () => parseBoardJson(JSON.stringify({ version: 99, title: "Test", columns: [] })),
            /Unsupported board schema version/i
        );
        assert.throws(
            () =>
                parseBoardJson(
                    JSON.stringify({
                        version: 1,
                        title: "Test",
                        columns: [
                            { id: "c1", title: "Col 1", wipLimit: 1, cards: [] },
                            { id: "c1", title: "Dup Col", wipLimit: 1, cards: [] },
                        ],
                    })
                ),
            /Duplicate column id/i
        );
        assert.throws(
            () =>
                parseBoardJson(
                    JSON.stringify({
                        version: 1,
                        title: "Test",
                        columns: [
                            {
                                id: "c1",
                                title: "Col 1",
                                wipLimit: 1,
                                cards: [{ id: "k1", title: "Task", priority: "urgent-invalid" }],
                            },
                        ],
                    })
                ),
            /Invalid priority/i
        );
    });

    it("persists state exclusively under the cradle:kanban-sprint-board:state namespace", () => {
        const memoryStorage = new Map();
        const mockStorage = {
            getItem: (k) => memoryStorage.get(k) ?? null,
            setItem: (k, v) => memoryStorage.set(k, v),
        };

        assert.equal(BOARD_STORAGE_KEY, "cradle:kanban-sprint-board:state");
        const store = createScopedBoardStore(mockStorage);
        const loaded = store.load();
        assert.equal(memoryStorage.has("cradle:kanban-sprint-board:state"), true);
        assert.equal(loaded.columns.length, 4);
    });
});
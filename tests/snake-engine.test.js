import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    createInitialState,
    MIN_GRID_SIZE,
} from "../projects/games/snake-game/snakeEngine.js";

describe("Snake Engine — createInitialState gridSize validation", () => {
    it("throws a RangeError for gridSize below MIN_GRID_SIZE (1 to 4)", () => {
        for (const invalidSize of [1, 2, 3, 4]) {
            assert.throws(
                () => createInitialState({ gridSize: invalidSize }),
                {
                    name: "RangeError",
                    message: new RegExp(`integer >= ${MIN_GRID_SIZE}`),
                },
                `Expected gridSize=${invalidSize} to throw RangeError`
            );
        }
    });

    it("throws a RangeError for zero, negative, float, NaN, and non-numeric gridSize values", () => {
        const invalidInputs = [0, -5, 5.5, NaN, Infinity, "10", null];
        for (const badValue of invalidInputs) {
            assert.throws(
                () => createInitialState({ gridSize: badValue }),
                RangeError,
                `Expected gridSize=${String(badValue)} to throw RangeError`
            );
        }
    });

    it("creates a valid state with in-bounds snake segments and non-null food at MIN_GRID_SIZE", () => {
        const state = createInitialState({ gridSize: MIN_GRID_SIZE });

        assert.equal(state.gridSize, MIN_GRID_SIZE);
        assert.equal(state.snake.length, 3);

        for (const segment of state.snake) {
            assert.ok(
                segment.x >= 0 && segment.x < MIN_GRID_SIZE,
                `Segment x=${segment.x} out of bounds`
            );
            assert.ok(
                segment.y >= 0 && segment.y < MIN_GRID_SIZE,
                `Segment y=${segment.y} out of bounds`
            );
        }

        assert.notEqual(state.food, null);
        assert.ok(state.food.x >= 0 && state.food.x < MIN_GRID_SIZE);
        assert.ok(state.food.y >= 0 && state.food.y < MIN_GRID_SIZE);
    });
});
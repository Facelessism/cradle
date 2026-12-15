import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    roundCoord,
    snapPoint,
    serializePathCommands,
    getReflectedControlPoint,
    computeAutoViewBox,
    buildSvgMarkup,
} from "../projects/editor/svg-bezier-playground/pathBuilder.js";

describe("SVG Path & Bezier Curve Playground — pathBuilder.js", () => {
    it("rounds floating-point coordinates accurately and normalizes -0 to 0", () => {
        assert.equal(roundCoord(12.3456, 2), 12.35);
        assert.equal(roundCoord(12.3449, 2), 12.34);
        assert.equal(roundCoord(99.999, 0), 100);
        assert.equal(Object.is(roundCoord(-0.0001, 2), -0), false);
        assert.equal(roundCoord(-0.0001, 2), 0);
    });

    it("snaps coordinates to the nearest grid step when enabled", () => {
        assert.deepEqual(snapPoint({ x: 23.4, y: 47.8 }, 10, true), { x: 20, y: 50 });
        assert.deepEqual(snapPoint({ x: 23.4, y: 47.8 }, 10, false), {
            x: 23.4,
            y: 47.8,
        });
    });

    it("serializes M, L, Q, C, S, and Z commands with readable and minified formatting", () => {
        const commands = [
            { type: "M", x: 10.126, y: 20.441 },
            { type: "L", x: 50, y: 20 },
            { type: "Q", cx: 75.5, cy: 5.25, x: 100, y: 20 },
            { type: "C", c1x: 110, c1y: 40, c2x: 140, c2y: 40, x: 150, y: 20 },
            { type: "S", c2x: 180, c2y: 0, x: 200, y: 20 },
            { type: "Z" },
        ];

        const readable = serializePathCommands(commands, { precision: 2, minify: false });
        assert.equal(
            readable,
            "M 10.13 20.44 L 50 20 Q 75.5 5.25, 100 20 C 110 40, 140 40, 150 20 S 180 0, 200 20 Z"
        );

        const minified = serializePathCommands(commands, { precision: 1, minify: true });
        assert.equal(
            minified,
            "M10.1 20.4L50 20Q75.5 5.3 100 20C110 40 140 40 150 20S180 0 200 20Z"
        );
    });

    it("computes reflected control points for smooth cubic (S) segments", () => {
        const commands = [
            { type: "M", x: 0, y: 0 },
            { type: "C", c1x: 10, c1y: 50, c2x: 80, c2y: 60, x: 100, y: 100 },
            { type: "S", c2x: 180, c2y: 120, x: 200, y: 100 },
        ];

        const reflected = getReflectedControlPoint(commands, 2);
        assert.deepEqual(reflected, { x: 120, y: 140 });
    });

    it("auto-fits viewBox dimensions around path anchors and control handles", () => {
        const commands = [
            { type: "M", x: 50, y: 100 },
            { type: "C", c1x: 50, c1y: 20, c2x: 250, c2y: 20, x: 250, y: 100 },
            { type: "Z" },
        ];

        const box = computeAutoViewBox(commands, { padding: 15, precision: 0 });
        assert.equal(box.minX, 35);
        assert.equal(box.minY, 5);
        assert.equal(box.width, 230);
        assert.equal(box.height, 110);
        assert.equal(box.viewBox, "35 5 230 110");

        const svg = buildSvgMarkup(commands, { padding: 15, precision: 0, minify: true });
        assert.match(svg, /viewBox="35 5 230 110"/);
        assert.match(svg, /d="M50 100C50 20 250 20 250 100Z"/);
    });

    it("rejects unsupported SVG path command types", () => {
        assert.throws(
            () => serializePathCommands([{ type: "A", x: 10, y: 20 }]),
            /Unsupported SVG path command/i
        );
    });
});
const ESCAPE_DESCRIPTIONS = Object.freeze({
    d: "Digit (0-9)",
    D: "Non-digit",
    w: "Word char (A-Z, a-z, 0-9, _)",
    W: "Non-word char",
    s: "Whitespace",
    S: "Non-whitespace",
    b: "Word boundary",
    B: "Non-word boundary",
    n: "Newline (\\n)",
    r: "Carriage return (\\r)",
    t: "Tab (\\t)",
});

const UNBOUNDED_QUANTIFIERS = new Set(["*", "+"]);

function isUnboundedQuantifier(quantifier) {
    if (!quantifier) return false;
    if (UNBOUNDED_QUANTIFIERS.has(quantifier.kind)) return true;
    if (quantifier.kind === "range" && quantifier.max === Infinity) return true;
    if (quantifier.kind === "range" && quantifier.max > quantifier.min && quantifier.max > 1) {
        return true;
    }
    return false;
}

export function parseRegexAst(pattern, flags = "") {
    if (typeof pattern !== "string") {
        throw new TypeError("Regex pattern must be a string.");
    }

    try {
        new RegExp(pattern, flags);
    } catch (err) {
        throw new SyntaxError(`Invalid regular expression: ${err.message}`);
    }

    let index = 0;
    let captureCount = 0;
    const captureGroups = [];

    function parseQuantifier() {
        if (index >= pattern.length) return null;
        const ch = pattern[index];

        if (ch === "*" || ch === "+" || ch === "?") {
            index += 1;
            let lazy = false;
            if (pattern[index] === "?") {
                lazy = true;
                index += 1;
            }
            const min = ch === "+" ? 1 : 0;
            const max = ch === "?" ? 1 : Infinity;
            const raw = `${ch}${lazy ? "?" : ""}`;
            return {
                type: "Quantifier",
                kind: ch,
                min,
                max,
                lazy,
                raw,
                label:
                    ch === "*"
                        ? `0 or more${lazy ? " (lazy)" : ""}`
                        : ch === "+"
                            ? `1 or more${lazy ? " (lazy)" : ""}`
                            : `0 or 1${lazy ? " (lazy)" : ""}`,
            };
        }

        if (ch === "{") {
            const rest = pattern.slice(index);
            const match = rest.match(/^\{(\d+)(?:,(\d*))?\}(\??)/);
            if (match) {
                index += match[0].length;
                const min = Number(match[1]);
                const max =
                    match[2] === undefined ? min : match[2] === "" ? Infinity : Number(match[2]);
                const lazy = match[3] === "?";
                return {
                    type: "Quantifier",
                    kind: "range",
                    min,
                    max,
                    lazy,
                    raw: match[0],
                    label:
                        min === max
                            ? `Exactly ${min}x`
                            : max === Infinity
                                ? `${min} or more${lazy ? " (lazy)" : ""}`
                                : `${min} to ${max}x${lazy ? " (lazy)" : ""}`,
                };
            }
        }

        return null;
    }

    function parseCharacterClass() {
        const start = index;
        index += 1;
        let negated = false;
        if (pattern[index] === "^") {
            negated = true;
            index += 1;
        }

        let content = "";
        while (index < pattern.length) {
            const ch = pattern[index];
            if (ch === "\\" && index + 1 < pattern.length) {
                content += ch + pattern[index + 1];
                index += 2;
                continue;
            }
            if (ch === "]") {
                index += 1;
                break;
            }
            content += ch;
            index += 1;
        }

        const raw = pattern.slice(start, index);
        return {
            type: "CharacterClass",
            negated,
            members: content,
            raw,
            label: negated ? `None of [${content}]` : `One of [${content}]`,
        };
    }

    function parseGroup() {
        const start = index;
        index += 1;

        let groupKind = "capturing";
        let groupName = null;
        let groupIndex = null;

        if (pattern[index] === "?") {
            index += 1;
            if (pattern[index] === ":") {
                groupKind = "non-capturing";
                index += 1;
            } else if (pattern[index] === "=") {
                groupKind = "lookahead-positive";
                index += 1;
            } else if (pattern[index] === "!") {
                groupKind = "lookahead-negative";
                index += 1;
            } else if (pattern[index] === "<") {
                index += 1;
                if (pattern[index] === "=") {
                    groupKind = "lookbehind-positive";
                    index += 1;
                } else if (pattern[index] === "!") {
                    groupKind = "lookbehind-negative";
                    index += 1;
                } else {
                    const nameEnd = pattern.indexOf(">", index);
                    if (nameEnd === -1) {
                        throw new SyntaxError("Unterminated named capture group.");
                    }
                    groupName = pattern.slice(index, nameEnd);
                    index = nameEnd + 1;
                    groupKind = "named";
                    captureCount += 1;
                    groupIndex = captureCount;
                }
            }
        } else {
            captureCount += 1;
            groupIndex = captureCount;
        }

        if (groupIndex !== null) {
            captureGroups.push({
                index: groupIndex,
                name: groupName,
                kind: groupKind,
            });
        }

        const body = parseAlternation(true);
        if (pattern[index] === ")") {
            index += 1;
        }

        const labelMap = {
            capturing: `Group #${groupIndex}`,
            named: `Group #${groupIndex} <${groupName}>`,
            "non-capturing": "Non-capturing (?:)",
            "lookahead-positive": "Positive Lookahead (?=)",
            "lookahead-negative": "Negative Lookahead (?!)",
            "lookbehind-positive": "Positive Lookbehind (?<=)",
            "lookbehind-negative": "Negative Lookbehind (?<!)",
        };

        return {
            type: "Group",
            kind: groupKind,
            index: groupIndex,
            name: groupName,
            label: labelMap[groupKind] || "Group",
            raw: pattern.slice(start, index),
            body,
        };
    }

    function parseAtom() {
        const ch = pattern[index];

        if (ch === "(") {
            return parseGroup();
        }

        if (ch === "[") {
            return parseCharacterClass();
        }

        if (ch === "^") {
            index += 1;
            return { type: "Anchor", kind: "start", raw: "^", label: "Start of line/string" };
        }

        if (ch === "$") {
            index += 1;
            return { type: "Anchor", kind: "end", raw: "$", label: "End of line/string" };
        }

        if (ch === ".") {
            index += 1;
            return { type: "Wildcard", raw: ".", label: "Any char (except newline)" };
        }

        if (ch === "\\") {
            index += 1;
            const next = pattern[index] || "";
            index += 1;

            if (/^[1-9]\d*$/.test(next)) {
                return {
                    type: "Backreference",
                    ref: Number(next),
                    raw: `\\${next}`,
                    label: `Backref #${next}`,
                };
            }

            if (next === "k" && pattern[index] === "<") {
                const end = pattern.indexOf(">", index + 1);
                if (end !== -1) {
                    const refName = pattern.slice(index + 1, end);
                    index = end + 1;
                    return {
                        type: "Backreference",
                        refName,
                        raw: `\\k<${refName}>`,
                        label: `Backref <${refName}>`,
                    };
                }
            }

            return {
                type: "Escape",
                code: next,
                raw: `\\${next}`,
                label: ESCAPE_DESCRIPTIONS[next] || `Literal "${next}"`,
            };
        }

        index += 1;
        return {
            type: "Literal",
            value: ch,
            raw: ch,
            label: ch === " " ? "Space" : `"${ch}"`,
        };
    }

    function parseSequence(stopAtParen) {
        const items = [];
        while (index < pattern.length) {
            const ch = pattern[index];
            if (ch === "|") break;
            if (stopAtParen && ch === ")") break;

            const atom = parseAtom();
            const quantifier = parseQuantifier();
            if (quantifier) {
                items.push({
                    type: "Repetition",
                    node: atom,
                    quantifier,
                });
            } else {
                items.push(atom);
            }
        }

        return {
            type: "Sequence",
            items,
        };
    }

    function parseAlternation(stopAtParen) {
        const branches = [parseSequence(stopAtParen)];
        while (index < pattern.length && pattern[index] === "|") {
            index += 1;
            branches.push(parseSequence(stopAtParen));
        }

        if (branches.length === 1) {
            return branches[0];
        }

        return {
            type: "Alternation",
            branches,
        };
    }

    const root = parseAlternation(false);
    const warnings = detectBacktrackingWarnings(root);

    return {
        type: "Regex",
        pattern,
        flags,
        root,
        captureGroups,
        warnings,
    };
}

export function detectBacktrackingWarnings(astRoot) {
    const warnings = [];

    function containsUnboundedRepetition(node) {
        if (!node) return false;
        if (node.type === "Repetition" && isUnboundedQuantifier(node.quantifier)) {
            return true;
        }
        if (node.type === "Sequence") {
            return node.items.some((item) => containsUnboundedRepetition(item));
        }
        if (node.type === "Alternation") {
            return node.branches.some((branch) => containsUnboundedRepetition(branch));
        }
        if (node.type === "Group") {
            return containsUnboundedRepetition(node.body);
        }
        return false;
    }

    function walk(node, insideUnboundedQuantifier = false) {
        if (!node) return;

        if (node.type === "Repetition") {
            const outerUnbounded = isUnboundedQuantifier(node.quantifier);
            if (outerUnbounded && insideUnboundedQuantifier) {
                warnings.push({
                    severity: "high",
                    code: "NESTED_UNBOUNDED_QUANTIFIER",
                    message: `Potential catastrophic backtracking: nested quantifier "${node.quantifier.raw}" inside an outer unbounded repetition.`,
                });
            }

            if (outerUnbounded && node.node.type === "Group") {
                const body = node.node.body;
                if (body.type === "Alternation" && body.branches.length > 1) {
                    warnings.push({
                        severity: "medium",
                        code: "QUANTIFIED_ALTERNATION",
                        message: `Quantified alternation "${node.node.raw}${node.quantifier.raw}" can cause exponential backtracking if branches overlap.`,
                    });
                }
            }

            walk(node.node, insideUnboundedQuantifier || outerUnbounded);
            return;
        }

        if (node.type === "Sequence") {
            for (let i = 0; i < node.items.length - 1; i += 1) {
                const curr = node.items[i];
                const next = node.items[i + 1];
                if (
                    curr.type === "Repetition" &&
                    next.type === "Repetition" &&
                    isUnboundedQuantifier(curr.quantifier) &&
                    isUnboundedQuantifier(next.quantifier) &&
                    curr.node.raw === next.node.raw
                ) {
                    warnings.push({
                        severity: "medium",
                        code: "ADJACENT_OVERLAPPING_QUANTIFIERS",
                        message: `Adjacent identical unbounded repetitions "${curr.node.raw}${curr.quantifier.raw}${next.node.raw}${next.quantifier.raw}" cause quadratic/exponential backtracking on non-matching input.`,
                    });
                }
            }
            for (const item of node.items) {
                walk(item, insideUnboundedQuantifier);
            }
            return;
        }

        if (node.type === "Alternation") {
            for (const branch of node.branches) {
                walk(branch, insideUnboundedQuantifier);
            }
            return;
        }

        if (node.type === "Group") {
            if (insideUnboundedQuantifier && containsUnboundedRepetition(node.body)) {
                warnings.push({
                    severity: "high",
                    code: "NESTED_GROUP_QUANTIFIER",
                    message: `Potential catastrophic backtracking (ReDoS): group "${node.raw}" contains an inner repetition inside an outer unbounded quantifier.`,
                });
            }
            walk(node.body, insideUnboundedQuantifier);
        }
    }

    walk(astRoot, false);
    return warnings;
}

function escapeSvgText(text) {
    return String(text)
        .replace(/&/g, "&")
        .replace(/</g, "<")
        .replace(/>/g, ">")
        .replace(/"/g, """);
}

function measureLayout(node) {
    const CHAR_W = 7.4;
    const PAD_X = 24;
    const NODE_H = 34;

    if (!node) {
        return { width: 40, height: NODE_H, anchorY: NODE_H / 2, render: () => "" };
    }

    if (node.type === "Sequence") {
        if (node.items.length === 0) {
            return {
                width: 56,
                height: NODE_H,
                anchorY: NODE_H / 2,
                render: (x, y) =>
                    `<line x1="${x}" y1="${y + NODE_H / 2}" x2="${x + 56}" y2="${y + NODE_H / 2}" class="rr-wire"/>`,
            };
        }

        const children = node.items.map((item) => measureLayout(item));
        const gap = 16;
        const totalWidth =
            children.reduce((sum, c) => sum + c.width, 0) + gap * (children.length - 1);
        const maxAbove = Math.max(...children.map((c) => c.anchorY));
        const maxBelow = Math.max(...children.map((c) => c.height - c.anchorY));
        const totalHeight = maxAbove + maxBelow;

        return {
            width: totalWidth,
            height: totalHeight,
            anchorY: maxAbove,
            render: (x, y) => {
                const parts = [];
                let cursorX = x;
                const railY = y + maxAbove;

                children.forEach((child, idx) => {
                    const childY = railY - child.anchorY;
                    parts.push(child.render(cursorX, childY));
                    if (idx < children.length - 1) {
                        parts.push(
                            `<line x1="${cursorX + child.width}" y1="${railY}" x2="${cursorX + child.width + gap
                            }" y2="${railY}" class="rr-wire"/>`
                        );
                    }
                    cursorX += child.width + gap;
                });

                return parts.join("");
            },
        };
    }

    if (node.type === "Alternation") {
        const branches = node.branches.map((b) => measureLayout(b));
        const branchGap = 14;
        const gutter = 24;
        const innerWidth = Math.max(...branches.map((b) => b.width));
        const totalWidth = innerWidth + gutter * 2;
        const totalHeight =
            branches.reduce((sum, b) => sum + b.height, 0) +
            branchGap * (branches.length - 1);
        const anchorY = branches[0].anchorY;

        return {
            width: totalWidth,
            height: totalHeight,
            anchorY,
            render: (x, y) => {
                const parts = [];
                const entryY = y + anchorY;
                const leftX = x;
                const rightX = x + totalWidth;
                let cursorY = y;

                branches.forEach((branch) => {
                    const branchAnchorY = cursorY + branch.anchorY;
                    const padLeft = (innerWidth - branch.width) / 2;
                    const childX = x + gutter + padLeft;

                    parts.push(branch.render(childX, cursorY));
                    parts.push(
                        `<path d="M ${leftX} ${entryY} C ${leftX + 12} ${entryY}, ${leftX + 12
                        } ${branchAnchorY}, ${leftX + gutter} ${branchAnchorY} L ${childX} ${branchAnchorY}" class="rr-wire" fill="none"/>`
                    );
                    parts.push(
                        `<path d="M ${childX + branch.width} ${branchAnchorY} L ${rightX - gutter
                        } ${branchAnchorY} C ${rightX - 12} ${branchAnchorY}, ${rightX - 12
                        } ${entryY}, ${rightX} ${entryY}" class="rr-wire" fill="none"/>`
                    );

                    cursorY += branch.height + branchGap;
                });

                return parts.join("");
            },
        };
    }

    if (node.type === "Repetition") {
        const inner = measureLayout(node.node);
        const loopMarginX = 18;
        const loopExtraBottom = 22;
        const totalWidth = inner.width + loopMarginX * 2;
        const totalHeight = inner.height + loopExtraBottom;
        const anchorY = inner.anchorY;
        const badgeText = escapeSvgText(node.quantifier.raw);

        return {
            width: totalWidth,
            height: totalHeight,
            anchorY,
            render: (x, y) => {
                const railY = y + anchorY;
                const loopY = y + inner.height + 10;
                const innerX = x + loopMarginX;
                const parts = [];

                parts.push(
                    `<line x1="${x}" y1="${railY}" x2="${innerX}" y2="${railY}" class="rr-wire"/>`
                );
                parts.push(inner.render(innerX, y));
                parts.push(
                    `<line x1="${innerX + inner.width}" y1="${railY}" x2="${x + totalWidth
                    }" y2="${railY}" class="rr-wire"/>`
                );

                if (node.quantifier.max > 1) {
                    parts.push(
                        `<path d="M ${innerX + inner.width + 6} ${railY} Q ${innerX + inner.width + 14
                        } ${railY} ${innerX + inner.width + 14} ${loopY} L ${innerX - 14
                        } ${loopY} Q ${innerX - 14} ${railY} ${innerX - 6} ${railY}" class="rr-loop" fill="none"/>`
                    );
                }

                if (node.quantifier.min === 0) {
                    parts.push(
                        `<path d="M ${x + 4} ${railY} Q ${x + 12} ${y - 6} ${x + totalWidth / 2
                        } ${y - 6} Q ${x + totalWidth - 12} ${y - 6} ${x + totalWidth - 4
                        } ${railY}" class="rr-skip" fill="none"/>`
                    );
                }

                parts.push(
                    `<text x="${x + totalWidth / 2}" y="${loopY + 11}" text-anchor="middle" class="rr-quant-label">${badgeText}</text>`
                );

                return parts.join("");
            },
        };
    }

    if (node.type === "Group") {
        const inner = measureLayout(node.body);
        const padX = 16;
        const topHeader = 20;
        const padBottom = 12;
        const headerText = escapeSvgText(node.label);
        const minLabelWidth = headerText.length * 6.8 + 20;
        const totalWidth = Math.max(inner.width + padX * 2, minLabelWidth);
        const totalHeight = inner.height + topHeader + padBottom;
        const anchorY = topHeader + inner.anchorY;
        const isLookaround = node.kind.startsWith("look");

        return {
            width: totalWidth,
            height: totalHeight,
            anchorY,
            render: (x, y) => {
                const railY = y + anchorY;
                const innerX = x + (totalWidth - inner.width) / 2;
                const boxClass = isLookaround ? "rr-group-box rr-lookaround" : "rr-group-box";

                return [
                    `<rect x="${x}" y="${y}" width="${totalWidth}" height="${totalHeight}" rx="8" class="${boxClass}"/>`,
                    `<text x="${x + 8}" y="${y + 13}" class="rr-group-title">${headerText}</text>`,
                    `<line x1="${x}" y1="${railY}" x2="${innerX}" y2="${railY}" class="rr-wire"/>`,
                    inner.render(innerX, y + topHeader),
                    `<line x1="${innerX + inner.width}" y1="${railY}" x2="${x + totalWidth
                    }" y2="${railY}" class="rr-wire"/>`,
                ].join("");
            },
        };
    }

    const label = node.label || node.raw || "";
    const width = Math.max(46, Math.round(label.length * CHAR_W + PAD_X));
    const typeClass = `rr-node-${node.type.toLowerCase()}`;

    return {
        width,
        height: NODE_H,
        anchorY: NODE_H / 2,
        render: (x, y) =>
            [
                `<rect x="${x}" y="${y}" width="${width}" height="${NODE_H}" rx="7" class="rr-box ${typeClass}"/>`,
                `<text x="${x + width / 2}" y="${y + NODE_H / 2 + 4
                }" text-anchor="middle" class="rr-label">${escapeSvgText(label)}</text>`,
            ].join(""),
    };
}

export function renderRegexRailroadSvg(astOrPattern, flags = "") {
    const ast =
        typeof astOrPattern === "string"
            ? parseRegexAst(astOrPattern, flags)
            : astOrPattern;

    const layout = measureLayout(ast.root);
    const marginX = 34;
    const marginY = 24;
    const svgWidth = Math.max(220, Math.round(layout.width + marginX * 2));
    const svgHeight = Math.max(96, Math.round(layout.height + marginY * 2));
    const railY = marginY + layout.anchorY;

    const startX = 14;
    const diagramX = marginX;
    const endX = svgWidth - 14;

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgWidth} ${svgHeight}" width="${svgWidth}" height="${svgHeight}" role="img" aria-label="Regex railroad syntax diagram">`,
        `  <circle cx="${startX}" cy="${railY}" r="5" class="rr-terminal" />`,
        `  <line x1="${startX + 5}" y1="${railY}" x2="${diagramX}" y2="${railY}" class="rr-wire" />`,
        `  ${layout.render(diagramX, marginY)}`,
        `  <line x1="${diagramX + layout.width}" y1="${railY}" x2="${endX - 5}" y2="${railY}" class="rr-wire" />`,
        `  <circle cx="${endX}" cy="${railY}" r="5" class="rr-terminal" />`,
        `</svg>`,
    ].join("\n");
}

export function evaluateRegexMatches(pattern, flags, sampleText) {
    const safeFlags = flags.includes("d") ? flags : `${flags}d`;
    const regex = new RegExp(pattern, safeFlags);
    const matches = [];

    if (!regex.global && !regex.sticky) {
        const m = regex.exec(sampleText);
        if (m) {
            matches.push({
                match: m[0],
                index: m.index,
                end: m.index + m[0].length,
                groups: m.slice(1),
                namedGroups: m.groups ? { ...m.groups } : {},
            });
        }
        return matches;
    }

    let execResult;
    let guard = 0;
    while ((execResult = regex.exec(sampleText)) !== null && guard < 500) {
        guard += 1;
        matches.push({
            match: execResult[0],
            index: execResult.index,
            end: execResult.index + execResult[0].length,
            groups: execResult.slice(1),
            namedGroups: execResult.groups ? { ...execResult.groups } : {},
        });

        if (execResult[0].length === 0) {
            regex.lastIndex += 1;
        }
    }

    return matches;
}
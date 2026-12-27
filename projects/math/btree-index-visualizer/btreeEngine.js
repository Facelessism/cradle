export const VALID_VARIANTS = new Set(["btree", "bplus"]);

export function createNode(keys = [], children = [], isLeaf = true, id = 1, nextLeafId = null) {
    return {
        id,
        keys: keys.slice(),
        children: children.slice(),
        isLeaf: Boolean(isLeaf),
        nextLeafId,
    };
}

export function cloneNode(node) {
    if (!node) return null;
    return {
        id: node.id,
        keys: node.keys.slice(),
        children: node.children.map((c) => cloneNode(c)),
        isLeaf: node.isLeaf,
        nextLeafId: node.nextLeafId,
    };
}

export function createEmptyTree(order = 3, variant = "bplus") {
    const safeOrder = Math.max(3, Math.min(7, Math.floor(Number(order) || 3)));
    const safeVariant = VALID_VARIANTS.has(variant) ? variant : "bplus";
    return {
        order: safeOrder,
        variant: safeVariant,
        nextNodeId: 2,
        root: createNode([], [], true, 1, null),
    };
}

export function cloneTree(tree) {
    return {
        order: tree.order,
        variant: tree.variant,
        nextNodeId: tree.nextNodeId,
        root: cloneNode(tree.root),
    };
}

function linkLeafPointers(root) {
    const leaves = [];
    function collect(node) {
        if (!node) return;
        if (node.isLeaf) {
            leaves.push(node);
            return;
        }
        for (const child of node.children) {
            collect(child);
        }
    }
    collect(root);
    for (let i = 0; i < leaves.length; i += 1) {
        leaves[i].nextLeafId = i + 1 < leaves.length ? leaves[i + 1].id : null;
    }
    return leaves.map((l) => l.id);
}

function lowerBoundIndex(keys, target) {
    let lo = 0;
    let hi = keys.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (keys[mid] < target) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}

export function insertKeyWithSnapshots(tree, rawKey) {
    const key = Number(rawKey);
    if (!Number.isFinite(key)) {
        throw new TypeError(`Insertion key "${rawKey}" must be a finite number.`);
    }

    const nextTree = cloneTree(tree);
    const maxKeys = nextTree.order - 1;
    const isBPlus = nextTree.variant === "bplus";
    const snapshots = [];

    function allocId() {
        const id = nextTree.nextNodeId;
        nextTree.nextNodeId += 1;
        return id;
    }

    function record(action, description, highlightNodeId = null, highlightKey = key) {
        if (isBPlus) {
            linkLeafPointers(nextTree.root);
        }
        snapshots.push({
            action,
            description,
            highlightNodeId,
            highlightKey,
            tree: cloneTree(nextTree),
        });
    }

    function insertRecursive(node) {
        if (node.isLeaf) {
            const idx = lowerBoundIndex(node.keys, key);
            if (node.keys[idx] === key) {
                record("duplicate", `Key ${key} already exists in leaf #${node.id}; skipped.`, node.id, key);
                return { split: false, duplicate: true };
            }

            node.keys.splice(idx, 0, key);
            record("insert", `Inserted key ${key} into leaf node #${node.id}.`, node.id, key);

            if (node.keys.length <= maxKeys) {
                return { split: false, duplicate: false };
            }

            const mid = Math.ceil(node.keys.length / 2);
            if (isBPlus) {
                const rightKeys = node.keys.splice(mid);
                const promotedKey = rightKeys[0];
                const rightNode = createNode(rightKeys, [], true, allocId(), node.nextLeafId);
                node.nextLeafId = rightNode.id;
                record(
                    "split-leaf",
                    `Leaf #${node.id} overflowed (>${maxKeys} keys). Split into #${node.id} and #${rightNode.id}; copied separator ${promotedKey} upward.`,
                    rightNode.id,
                    promotedKey
                );
                return { split: true, promotedKey, rightNode, duplicate: false };
            }

            const medianIdx = Math.floor(node.keys.length / 2);
            const promotedKey = node.keys[medianIdx];
            const rightKeys = node.keys.slice(medianIdx + 1);
            node.keys = node.keys.slice(0, medianIdx);
            const rightNode = createNode(rightKeys, [], true, allocId(), null);
            record(
                "split-leaf",
                `Leaf #${node.id} overflowed (>${maxKeys} keys). Split into #${node.id} and #${rightNode.id}; promoted median ${promotedKey}.`,
                node.id,
                promotedKey
            );
            return { split: true, promotedKey, rightNode, duplicate: false };
        }

        let childIdx = 0;
        while (childIdx < node.keys.length && key >= node.keys[childIdx]) {
            childIdx += 1;
        }

        const result = insertRecursive(node.children[childIdx]);
        if (!result.split) {
            return result;
        }

        node.keys.splice(childIdx, 0, result.promotedKey);
        node.children.splice(childIdx + 1, 0, result.rightNode);
        record(
            "promote",
            `Inserted separator ${result.promotedKey} into internal node #${node.id}.`,
            node.id,
            result.promotedKey
        );

        if (node.keys.length <= maxKeys) {
            return { split: false, duplicate: false };
        }

        const medianIdx = Math.floor(node.keys.length / 2);
        const promotedKey = node.keys[medianIdx];
        const rightKeys = node.keys.slice(medianIdx + 1);
        const rightChildren = node.children.slice(medianIdx + 1);
        node.keys = node.keys.slice(0, medianIdx);
        node.children = node.children.slice(0, medianIdx + 1);
        const rightNode = createNode(rightKeys, rightChildren, false, allocId(), null);

        record(
            "split-internal",
            `Internal node #${node.id} overflowed. Split into #${node.id} and #${rightNode.id}; promoted median ${promotedKey}.`,
            rightNode.id,
            promotedKey
        );
        return { split: true, promotedKey, rightNode, duplicate: false };
    }

    const rootResult = insertRecursive(nextTree.root);
    if (rootResult.split) {
        const newRoot = createNode(
            [rootResult.promotedKey],
            [nextTree.root, rootResult.rightNode],
            false,
            allocId(),
            null
        );
        nextTree.root = newRoot;
        record(
            "new-root",
            `Root split propagated! Created new root #${newRoot.id} with key ${rootResult.promotedKey} (height +1).`,
            newRoot.id,
            rootResult.promotedKey
        );
    }

    if (isBPlus) {
        linkLeafPointers(nextTree.root);
    }

    return {
        tree: nextTree,
        duplicate: Boolean(rootResult.duplicate),
        snapshots,
    };
}

export function searchKey(tree, rawKey) {
    const key = Number(rawKey);
    const visitedNodeIds = [];
    let node = tree.root;

    while (node) {
        visitedNodeIds.push(node.id);
        if (node.isLeaf) {
            const idx = node.keys.indexOf(key);
            return {
                found: idx !== -1,
                nodeId: node.id,
                keyIndex: idx,
                visitedNodeIds,
            };
        }

        if (tree.variant === "btree") {
            const exactIdx = node.keys.indexOf(key);
            if (exactIdx !== -1) {
                return {
                    found: true,
                    nodeId: node.id,
                    keyIndex: exactIdx,
                    visitedNodeIds,
                };
            }
        }

        let childIdx = 0;
        while (childIdx < node.keys.length && key >= node.keys[childIdx]) {
            childIdx += 1;
        }
        node = node.children[childIdx];
    }

    return {
        found: false,
        nodeId: null,
        keyIndex: -1,
        visitedNodeIds,
    };
}

export function rangeScanKeys(tree, rawMin, rawMax) {
    const minVal = Math.min(Number(rawMin), Number(rawMax));
    const maxVal = Math.max(Number(rawMin), Number(rawMax));
    const matchedKeys = [];
    const visitedNodeIds = [];

    if (tree.variant === "bplus") {
        let node = tree.root;
        while (node && !node.isLeaf) {
            visitedNodeIds.push(node.id);
            let childIdx = 0;
            while (childIdx < node.keys.length && minVal >= node.keys[childIdx]) {
                childIdx += 1;
            }
            node = node.children[childIdx];
        }

        const leafIndex = new Map();
        (function indexLeaves(n) {
            if (!n) return;
            if (n.isLeaf) leafIndex.set(n.id, n);
            else n.children.forEach(indexLeaves);
        })(tree.root);

        while (node) {
            visitedNodeIds.push(node.id);
            let done = false;
            for (const k of node.keys) {
                if (k > maxVal) {
                    done = true;
                    break;
                }
                if (k >= minVal) {
                    matchedKeys.push(k);
                }
            }
            if (done || node.nextLeafId === null) break;
            node = leafIndex.get(node.nextLeafId) || null;
        }
    } else {
        function dfs(n) {
            if (!n) return;
            visitedNodeIds.push(n.id);
            for (let i = 0; i < n.keys.length; i += 1) {
                if (!n.isLeaf) dfs(n.children[i]);
                if (n.keys[i] >= minVal && n.keys[i] <= maxVal) {
                    matchedKeys.push(n.keys[i]);
                }
            }
            if (!n.isLeaf) dfs(n.children[n.children.length - 1]);
        }
        dfs(tree.root);
    }

    return { minVal, maxVal, matchedKeys, visitedNodeIds };
}

export function getTreeMetrics(tree) {
    let nodeCount = 0;
    let leafCount = 0;
    let keyCount = 0;
    let height = 0;

    function walk(node, depth) {
        if (!node) return;
        nodeCount += 1;
        keyCount += node.keys.length;
        if (node.isLeaf) {
            leafCount += 1;
            if (depth > height) height = depth;
            return;
        }
        for (const c of node.children) {
            walk(c, depth + 1);
        }
    }

    walk(tree.root, 1);

    return {
        order: tree.order,
        variant: tree.variant,
        height,
        nodeCount,
        leafCount,
        keyCount,
    };
}

export function buildTreeLayout(root, options = {}) {
    const levelHeight = Number(options.levelHeight ?? 84);
    const keyWidth = Number(options.keyWidth ?? 34);
    const nodePadX = Number(options.nodePadX ?? 14);
    const nodeHeight = Number(options.nodeHeight ?? 36);
    const siblingGap = Number(options.siblingGap ?? 22);

    const widthMap = new Map();
    const nodeWidthMap = new Map();

    function measure(node) {
        const ownWidth = Math.max(46, node.keys.length * keyWidth + nodePadX * 2);
        nodeWidthMap.set(node.id, ownWidth);
        if (node.isLeaf || node.children.length === 0) {
            widthMap.set(node.id, ownWidth);
            return ownWidth;
        }
        let childrenTotal = 0;
        node.children.forEach((child, idx) => {
            childrenTotal += measure(child);
            if (idx > 0) childrenTotal += siblingGap;
        });
        const span = Math.max(ownWidth, childrenTotal);
        widthMap.set(node.id, span);
        return span;
    }

    const totalWidth = measure(root);
    const nodes = [];
    const edges = [];
    const leafChain = [];

    function assign(node, leftX, depth) {
        const subtreeW = widthMap.get(node.id);
        const ownW = nodeWidthMap.get(node.id);
        const cx = leftX + subtreeW / 2;
        const x = cx - ownW / 2;
        const y = 32 + depth * levelHeight;

        nodes.push({
            id: node.id,
            keys: node.keys,
            isLeaf: node.isLeaf,
            nextLeafId: node.nextLeafId,
            x,
            y,
            cx,
            width: ownW,
            height: nodeHeight,
            depth,
        });

        if (node.isLeaf) {
            leafChain.push({ id: node.id, nextLeafId: node.nextLeafId, x, y, width: ownW, height: nodeHeight });
            return;
        }

        let cursorX = leftX;
        const totalChildrenW = node.children.reduce(
            (acc, c, i) => acc + widthMap.get(c.id) + (i > 0 ? siblingGap : 0),
            0
        );
        cursorX += (subtreeW - totalChildrenW) / 2;

        for (const child of node.children) {
            const childSpan = widthMap.get(child.id);
            const childCx = cursorX + childSpan / 2;
            edges.push({
                fromX: cx,
                fromY: y + nodeHeight,
                toX: childCx,
                toY: 32 + (depth + 1) * levelHeight,
            });
            assign(child, cursorX, depth + 1);
            cursorX += childSpan + siblingGap;
        }
    }

    assign(root, 32, 0);

    const maxDepth = nodes.reduce((m, n) => Math.max(m, n.depth), 0);
    return {
        width: Math.max(520, totalWidth + 64),
        height: Math.max(220, (maxDepth + 1) * levelHeight + 70),
        nodes,
        edges,
        leafChain,
    };
}

export const PRESET_SEQUENCES = Object.freeze({
    sequential: [10, 20, 30, 40, 50, 60, 70, 80, 90],
    balanced: [50, 25, 75, 10, 35, 60, 90, 5, 15, 30, 40],
    splits: [15, 42, 8, 23, 4, 16, 55, 62, 71, 88, 95],
});
export const PRESET_SAMPLES = Object.freeze({
    english: {
        name: "Information Theory Excerpt",
        text: "the quick brown fox jumps over the lazy dog while optimal prefix codes compress frequent symbols into shorter bitstrings",
    },
    repetitive: {
        name: "Highly Redundant Signal",
        text: "AAAAAABBBBCCCDDEAAAAAABBBBCCCDDEAAAAAABBBBCCCDDE",
    },
    code: {
        name: "Source Code Snippet",
        text: "function encode(str) { return str.split('').map((c) => table[c]).join(''); }",
    },
});

export function buildFrequencyTable(text) {
    if (typeof text !== "string" || text.length === 0) {
        return new Map();
    }
    const freq = new Map();
    for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        freq.set(ch, (freq.get(ch) || 0) + 1);
    }
    return freq;
}

export function computeShannonEntropy(freqMap, totalLength) {
    if (!freqMap || totalLength <= 0) {
        return 0;
    }
    let entropy = 0;
    for (const count of freqMap.values()) {
        const p = count / totalLength;
        if (p > 0) {
            entropy -= p * Math.log2(p);
        }
    }
    return entropy;
}

export class MinPriorityQueue {
    constructor(compareFn) {
        this.heap = [];
        this.compare = compareFn || ((a, b) => a.freq - b.freq);
    }

    get size() {
        return this.heap.length;
    }

    push(item) {
        this.heap.push(item);
        this._siftUp(this.heap.length - 1);
    }

    pop() {
        if (this.heap.length === 0) return null;
        const top = this.heap[0];
        const last = this.heap.pop();
        if (this.heap.length > 0) {
            this.heap[0] = last;
            this._siftDown(0);
        }
        return top;
    }

    _siftUp(index) {
        let i = index;
        while (i > 0) {
            const parent = Math.floor((i - 1) / 2);
            if (this.compare(this.heap[i], this.heap[parent]) < 0) {
                const tmp = this.heap[i];
                this.heap[i] = this.heap[parent];
                this.heap[parent] = tmp;
                i = parent;
            } else {
                break;
            }
        }
    }

    _siftDown(index) {
        let i = index;
        const n = this.heap.length;
        while (true) {
            const left = 2 * i + 1;
            const right = 2 * i + 2;
            let smallest = i;

            if (left < n && this.compare(this.heap[left], this.heap[smallest]) < 0) {
                smallest = left;
            }
            if (right < n && this.compare(this.heap[right], this.heap[smallest]) < 0) {
                smallest = right;
            }
            if (smallest !== i) {
                const tmp = this.heap[i];
                this.heap[i] = this.heap[smallest];
                this.heap[smallest] = tmp;
                i = smallest;
            } else {
                break;
            }
        }
    }
}

export function buildHuffmanTree(freqMap) {
    if (!freqMap || freqMap.size === 0) {
        return null;
    }

    const pq = new MinPriorityQueue((a, b) => {
        if (a.freq !== b.freq) return a.freq - b.freq;
        return a.id - b.id;
    });

    let nextId = 0;
    for (const [symbol, freq] of [...freqMap.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
        pq.push({
            id: nextId++,
            symbol,
            freq,
            left: null,
            right: null,
        });
    }

    if (pq.size === 1) {
        return pq.pop();
    }

    while (pq.size > 1) {
        const left = pq.pop();
        const right = pq.pop();
        pq.push({
            id: nextId++,
            symbol: null,
            freq: left.freq + right.freq,
            left,
            right,
        });
    }

    return pq.pop();
}

export function extractCodeLengths(root) {
    const lengths = new Map();
    if (!root) return lengths;

    if (root.symbol !== null) {
        lengths.set(root.symbol, 1);
        return lengths;
    }

    function traverse(node, depth) {
        if (!node) return;
        if (node.symbol !== null) {
            lengths.set(node.symbol, depth);
            return;
        }
        traverse(node.left, depth + 1);
        traverse(node.right, depth + 1);
    }

    traverse(root, 0);
    return lengths;
}

export function buildCanonicalCodebook(codeLengths) {
    if (!codeLengths || codeLengths.size === 0) {
        return new Map();
    }

    const entries = [...codeLengths.entries()].sort((a, b) => {
        if (a[1] !== b[1]) return a[1] - b[1];
        return a[0].charCodeAt(0) - b[0].charCodeAt(0);
    });

    const codebook = new Map();
    let code = 0;
    let prevLen = entries[0][1];

    for (const [symbol, len] of entries) {
        if (len > prevLen) {
            code <<= len - prevLen;
            prevLen = len;
        }
        codebook.set(symbol, code.toString(2).padStart(len, "0"));
        code += 1;
    }

    return codebook;
}

export function buildStandardCodebook(root) {
    const codebook = new Map();
    if (!root) return codebook;

    if (root.symbol !== null) {
        codebook.set(root.symbol, "0");
        return codebook;
    }

    function traverse(node, prefix) {
        if (!node) return;
        if (node.symbol !== null) {
            codebook.set(node.symbol, prefix);
            return;
        }
        traverse(node.left, `${prefix}0`);
        traverse(node.right, `${prefix}1`);
    }

    traverse(root, "");
    return codebook;
}

export function encodeWithCodebook(text, codebook) {
    if (!text) return "";
    let bitstring = "";
    for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        const code = codebook.get(ch);
        if (code === undefined) {
            throw new Error(`Symbol "${ch}" is missing from the Huffman codebook.`);
        }
        bitstring += code;
    }
    return bitstring;
}

export function decodeWithCodebook(bitstring, codebook) {
    if (!bitstring) return "";
    const reverse = new Map();
    for (const [symbol, code] of codebook.entries()) {
        reverse.set(code, symbol);
    }

    let output = "";
    let buffer = "";
    for (let i = 0; i < bitstring.length; i += 1) {
        const bit = bitstring[i];
        if (bit !== "0" && bit !== "1") {
            throw new SyntaxError(`Invalid bit character "${bit}" at index ${i}.`);
        }
        buffer += bit;
        if (reverse.has(buffer)) {
            output += reverse.get(buffer);
            buffer = "";
        }
    }

    if (buffer.length > 0) {
        throw new SyntaxError(`Truncated or invalid bitstring suffix "${buffer}".`);
    }

    return output;
}

export function analyzeHuffmanCompression(text, options = {}) {
    const useCanonical = options.canonical !== false;
    if (typeof text !== "string" || text.length === 0) {
        return {
            totalChars: 0,
            uniqueSymbols: 0,
            entropy: 0,
            avgCodeLength: 0,
            originalBits: 0,
            compressedBits: 0,
            compressionRatio: 1,
            savingsPercent: 0,
            codebook: new Map(),
            frequencies: new Map(),
            encodedBits: "",
            decodedText: "",
            lossless: true,
            tree: null,
        };
    }

    const frequencies = buildFrequencyTable(text);
    const tree = buildHuffmanTree(frequencies);
    const codeLengths = extractCodeLengths(tree);
    const codebook = useCanonical
        ? buildCanonicalCodebook(codeLengths)
        : buildStandardCodebook(tree);

    const encodedBits = encodeWithCodebook(text, codebook);
    const decodedText = decodeWithCodebook(encodedBits, codebook);
    const entropy = computeShannonEntropy(frequencies, text.length);

    const originalBits = text.length * 8;
    const compressedBits = encodedBits.length;
    const avgCodeLength = compressedBits / text.length;
    const compressionRatio = originalBits / Math.max(1, compressedBits);
    const savingsPercent = ((originalBits - compressedBits) / originalBits) * 100;

    return {
        totalChars: text.length,
        uniqueSymbols: frequencies.size,
        entropy,
        avgCodeLength,
        originalBits,
        compressedBits,
        compressionRatio,
        savingsPercent,
        codebook,
        frequencies,
        encodedBits,
        decodedText,
        lossless: decodedText === text,
        tree,
    };
}

export function formatDisplaySymbol(ch) {
    if (ch === " ") return "␠ (space)";
    if (ch === "\n") return "↵ (newline)";
    if (ch === "\t") return "⇥ (tab)";
    return ch;
}
export const PRESET_SETS = Object.freeze({
    domains: {
        name: "Blocked Domains",
        m: 128,
        k: 3,
        items: [
            "malware.test",
            "phish.example",
            "spam-hub.net",
            "tracker.invalid",
            "ads-farm.local",
            "bad-cdn.test",
            "spoof-bank.example",
            "click-bait.net",
        ],
        probeQuery: "safe-docs.example",
    },
    users: {
        name: "Username Reservation",
        m: 256,
        k: 4,
        items: [
            "aditya",
            "alex",
            "sam",
            "priya",
            "maya",
            "rohan",
            "kiran",
            "dev_ops",
            "admin",
            "cradle_bot",
        ],
        probeQuery: "new_user_99",
    },
    dense: {
        name: "High Saturation (False Positives Demo)",
        m: 64,
        k: 3,
        items: [
            "alpha",
            "beta",
            "gamma",
            "delta",
            "epsilon",
            "zeta",
            "eta",
            "theta",
            "iota",
            "kappa",
            "lambda",
            "mu",
            "nu",
            "xi",
        ],
        probeQuery: "omega",
    },
});

export function fnv1aHash32(str, seed = 2166136261) {
    let hash = seed >>> 0;
    const input = String(str ?? "");
    for (let i = 0; i < input.length; i += 1) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash >>> 0;
}

export function secondaryHash32(str) {
    let hash = 5381;
    const input = String(str ?? "");
    for (let i = 0; i < input.length; i += 1) {
        hash = (Math.imul(hash, 33) ^ input.charCodeAt(i)) >>> 0;
    }
    return (hash | 1) >>> 0;
}

export function computeBitPositions(value, m, k) {
    const size = Math.max(8, Math.floor(Number(m) || 128));
    const hashes = Math.max(1, Math.min(16, Math.floor(Number(k) || 3)));
    const h1 = fnv1aHash32(value);
    const h2 = secondaryHash32(value);
    const positions = [];

    for (let i = 0; i < hashes; i += 1) {
        const combined = (h1 + Math.imul(i, h2)) >>> 0;
        positions.push(combined % size);
    }
    return positions;
}

export function solveOptimalParameters(expectedItems, targetFalsePositiveRate = 0.01) {
    const n = Math.max(1, Math.floor(Number(expectedItems) || 10));
    const p = Math.max(1e-6, Math.min(0.5, Number(targetFalsePositiveRate) || 0.01));
    const ln2 = Math.LN2;
    const m = Math.max(8, Math.ceil(-(n * Math.log(p)) / (ln2 * ln2)));
    const k = Math.max(1, Math.min(16, Math.round((m / n) * ln2)));
    const actualTheoreticalP = computeTheoreticalFalsePositiveRate(m, k, n);

    return {
        n,
        targetP: p,
        m,
        k,
        actualTheoreticalP,
        bitsPerElement: m / n,
    };
}

export function computeTheoreticalFalsePositiveRate(m, k, n) {
    const size = Math.max(1, Number(m) || 1);
    const hashes = Math.max(1, Number(k) || 1);
    const count = Math.max(0, Number(n) || 0);
    if (count === 0) return 0;
    const exponent = -(hashes * count) / size;
    return Math.pow(1 - Math.exp(exponent), hashes);
}

export class BloomFilter {
    constructor(m = 128, k = 3) {
        this.m = Math.max(8, Math.min(1024, Math.floor(Number(m) || 128)));
        this.k = Math.max(1, Math.min(16, Math.floor(Number(k) || 3)));
        this.bytes = new Uint8Array(Math.ceil(this.m / 8));
        this.insertedCount = 0;
        this.exactSet = new Set();
    }

    _setBit(index) {
        const byteIdx = index >>> 3;
        const bitMask = 1 << (index & 7);
        this.bytes[byteIdx] |= bitMask;
    }

    _getBit(index) {
        const byteIdx = index >>> 3;
        const bitMask = 1 << (index & 7);
        return (this.bytes[byteIdx] & bitMask) !== 0;
    }

    getBitArray() {
        const bits = new Array(this.m);
        for (let i = 0; i < this.m; i += 1) {
            bits[i] = this._getBit(i) ? 1 : 0;
        }
        return bits;
    }

    countSetBits() {
        let total = 0;
        for (let i = 0; i < this.m; i += 1) {
            if (this._getBit(i)) total += 1;
        }
        return total;
    }

    add(item) {
        const key = String(item ?? "").trim();
        if (!key) return [];
        const positions = computeBitPositions(key, this.m, this.k);
        for (let i = 0; i < positions.length; i += 1) {
            this._setBit(positions[i]);
        }
        if (!this.exactSet.has(key)) {
            this.exactSet.add(key);
            this.insertedCount += 1;
        }
        return positions;
    }

    has(item) {
        const key = String(item ?? "").trim();
        if (!key) {
            return { mightContain: false, positions: [], hitBits: [], isFalsePositive: false };
        }
        const positions = computeBitPositions(key, this.m, this.k);
        const hitBits = positions.map((pos) => this._getBit(pos));
        const mightContain = hitBits.every(Boolean);
        const inExactSet = this.exactSet.has(key);

        return {
            key,
            mightContain,
            inExactSet,
            isFalsePositive: mightContain && !inExactSet,
            positions,
            hitBits,
        };
    }

    getStats() {
        const setBits = this.countSetBits();
        const fillRatio = setBits / this.m;
        const theoreticalFpr = computeTheoreticalFalsePositiveRate(
            this.m,
            this.k,
            this.insertedCount
        );
        return {
            m: this.m,
            k: this.k,
            n: this.insertedCount,
            setBits,
            fillRatio,
            byteSize: this.bytes.length,
            theoreticalFpr,
        };
    }

    estimateEmpiricalFpr(probeCount = 500) {
        const totalProbes = Math.max(50, Math.floor(Number(probeCount) || 500));
        let falsePositives = 0;
        let tested = 0;
        let i = 0;

        while (tested < totalProbes) {
            const candidate = `__probe_item_${i}_${this.m}_${this.k}`;
            i += 1;
            if (this.exactSet.has(candidate)) continue;
            tested += 1;
            if (this.has(candidate).mightContain) {
                falsePositives += 1;
            }
        }

        return {
            tested,
            falsePositives,
            empiricalFpr: falsePositives / tested,
        };
    }
}
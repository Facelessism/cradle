export const MIN_SIEVE_LIMIT = 2;
export const MAX_SIEVE_LIMIT = 400;

function assertPositiveInteger(value, label = "value", min = 1) {
    if (typeof value !== "number" || !Number.isInteger(value) || value < min) {
        throw new RangeError(
            `Invalid ${label} (${String(value)}): expected an integer >= ${min}.`
        );
    }
}

export function buildSieveSteps(limit) {
    assertPositiveInteger(limit, "limit", MIN_SIEVE_LIMIT);
    if (limit > MAX_SIEVE_LIMIT) {
        throw new RangeError(
            `Sieve limit ${limit} exceeds visualization cap (${MAX_SIEVE_LIMIT}).`
        );
    }

    const states = new Array(limit + 1).fill("unvisited");
    const eliminatedBy = new Array(limit + 1).fill(null);
    states[0] = "non-prime";
    states[1] = "non-prime";

    const snapshots = [
        {
            step: 0,
            currentPrime: null,
            activeMultiple: null,
            eliminatedInStep: [],
            states: states.slice(),
            eliminatedBy: eliminatedBy.slice(),
            primesFound: [],
            description: `Initialized grid from 2 to ${limit}. Marked 1 as neither prime nor composite.`,
        },
    ];

    const root = Math.floor(Math.sqrt(limit));
    let stepCounter = 0;

    for (let p = 2; p <= root; p += 1) {
        if (states[p] !== "unvisited") {
            continue;
        }

        states[p] = "prime";
        const eliminatedNow = [];

        for (let multiple = p * p; multiple <= limit; multiple += p) {
            if (states[multiple] === "unvisited") {
                states[multiple] = "composite";
                eliminatedBy[multiple] = p;
                eliminatedNow.push(multiple);
            }
        }

        stepCounter += 1;
        const primesSoFar = [];
        for (let k = 2; k <= limit; k += 1) {
            if (states[k] === "prime") primesSoFar.push(k);
        }

        snapshots.push({
            step: stepCounter,
            currentPrime: p,
            activeMultiple: eliminatedNow.length > 0 ? eliminatedNow[eliminatedNow.length - 1] : null,
            eliminatedInStep: eliminatedNow,
            states: states.slice(),
            eliminatedBy: eliminatedBy.slice(),
            primesFound: primesSoFar,
            description:
                eliminatedNow.length > 0
                    ? `Prime ${p}: eliminated ${eliminatedNow.length} composite multiple(s) starting at ${p * p}.`
                    : `Prime ${p}: all multiples >= ${p * p} were already eliminated by smaller primes.`,
        });
    }

    for (let k = 2; k <= limit; k += 1) {
        if (states[k] === "unvisited") {
            states[k] = "prime";
        }
    }

    const allPrimes = [];
    for (let k = 2; k <= limit; k += 1) {
        if (states[k] === "prime") allPrimes.push(k);
    }

    snapshots.push({
        step: stepCounter + 1,
        currentPrime: null,
        activeMultiple: null,
        eliminatedInStep: [],
        states: states.slice(),
        eliminatedBy: eliminatedBy.slice(),
        primesFound: allPrimes,
        description: `Sieve complete: promoted all remaining unmarked cells > √${limit} (${root}) to prime (${allPrimes.length} primes total).`,
    });

    return snapshots;
}

export function primeFactorize(n) {
    assertPositiveInteger(n, "n", 1);

    if (n === 1) {
        return {
            n: 1,
            factors: [],
            canonical: "1 (unit — no prime factors)",
            divisorCount: 1,
            isPrime: false,
        };
    }

    let remaining = n;
    const factors = [];

    let count2 = 0;
    while (remaining % 2 === 0) {
        count2 += 1;
        remaining /= 2;
    }
    if (count2 > 0) {
        factors.push({ prime: 2, exponent: count2 });
    }

    for (let d = 3; d * d <= remaining; d += 2) {
        let count = 0;
        while (remaining % d === 0) {
            count += 1;
            remaining /= d;
        }
        if (count > 0) {
            factors.push({ prime: d, exponent: count });
        }
    }

    if (remaining > 1) {
        factors.push({ prime: remaining, exponent: 1 });
    }

    const canonical = factors
        .map((f) => (f.exponent === 1 ? `${f.prime}` : `${f.prime}^${f.exponent}`))
        .join(" × ");

    const divisorCount = factors.reduce((prod, f) => prod * (f.exponent + 1), 1);
    const isPrime = factors.length === 1 && factors[0].exponent === 1;

    return {
        n,
        factors,
        canonical,
        divisorCount,
        isPrime,
    };
}

export function eulerTotient(n) {
    assertPositiveInteger(n, "n", 1);
    if (n === 1) return 1;

    const { factors } = primeFactorize(n);
    let result = n;
    for (const { prime } of factors) {
        result = (result / prime) * (prime - 1);
    }
    return Math.round(result);
}

export function gcd(a, b) {
    assertPositiveInteger(Math.abs(a), "a", 0);
    assertPositiveInteger(Math.abs(b), "b", 0);
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
        const rem = x % y;
        x = y;
        y = rem;
    }
    return x;
}

export function lcm(a, b) {
    assertPositiveInteger(Math.abs(a), "a", 0);
    assertPositiveInteger(Math.abs(b), "b", 0);
    if (a === 0 || b === 0) return 0;
    return Math.abs((a / gcd(a, b)) * b);
}

function modPowBigInt(base, exp, mod) {
    let result = 1n;
    let b = base % mod;
    let e = exp;
    while (e > 0n) {
        if ((e & 1n) === 1n) {
            result = (result * b) % mod;
        }
        e >>= 1n;
        b = (b * b) % mod;
    }
    return result;
}

export function isPrimeMillerRabin(n) {
    assertPositiveInteger(n, "n", 0);
    if (n < 2) return false;
    if (n === 2 || n === 3) return true;
    if (n % 2 === 0) return false;

    const bigN = BigInt(n);
    let d = bigN - 1n;
    let s = 0;
    while ((d & 1n) === 0n) {
        d >>= 1n;
        s += 1;
    }

    const witnesses = [2n, 3n, 5n, 7n, 11n, 13n, 17n];
    for (const a of witnesses) {
        if (a >= bigN) break;
        let x = modPowBigInt(a, d, bigN);
        if (x === 1n || x === bigN - 1n) continue;

        let composite = true;
        for (let r = 1; r < s; r += 1) {
            x = (x * x) % bigN;
            if (x === bigN - 1n) {
                composite = false;
                break;
            }
        }
        if (composite) return false;
    }

    return true;
}
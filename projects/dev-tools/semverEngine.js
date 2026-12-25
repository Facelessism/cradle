const SEMVER_CORE_REGEX =
    /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

const PRERELEASE_ID_REGEX = /^[0-9A-Za-z-]+$/;
const NUMERIC_ID_REGEX = /^(0|[1-9]\d*)$/;

export function parseSemver(input, options = {}) {
    if (typeof input !== "string") {
        throw new TypeError("SemVer input must be a string.");
    }

    const trimmed = input.trim();
    const match = trimmed.match(SEMVER_CORE_REGEX);
    if (!match) {
        throw new SyntaxError(
            `Invalid SemVer 2.0.0 string "${input}": expected MAJOR.MINOR.PATCH[-prerelease][+build].`
        );
    }

    const major = Number(match[1]);
    const minor = Number(match[2]);
    const patch = Number(match[3]);
    const prerelease = match[4] ? match[4].split(".") : [];
    const build = match[5] ? match[5].split(".") : [];

    for (const id of prerelease) {
        if (!PRERELEASE_ID_REGEX.test(id)) {
            throw new SyntaxError(`Invalid prerelease identifier "${id}" in "${input}".`);
        }
        if (/^\d+$/.test(id) && id.length > 1 && id.startsWith("0")) {
            throw new SyntaxError(
                `Leading zeros are disallowed in numeric prerelease identifier "${id}".`
            );
        }
    }

    for (const id of build) {
        if (!PRERELEASE_ID_REGEX.test(id)) {
            throw new SyntaxError(`Invalid build metadata identifier "${id}" in "${input}".`);
        }
    }

    if (options.strict && trimmed.startsWith("v")) {
        throw new SyntaxError(`Strict SemVer 2.0.0 disallows leading "v" prefix in "${input}".`);
    }

    const canonicalCore = `${major}.${minor}.${patch}`;
    const canonical =
        canonicalCore +
        (prerelease.length > 0 ? `-${prerelease.join(".")}` : "") +
        (build.length > 0 ? `+${build.join(".")}` : "");

    return {
        raw: trimmed,
        canonical,
        core: canonicalCore,
        major,
        minor,
        patch,
        prerelease,
        build,
        hasPrerelease: prerelease.length > 0,
    };
}

export function isValidSemver(input, options = {}) {
    try {
        parseSemver(input, options);
        return true;
    } catch {
        return false;
    }
}

function compareIdentifiers(a, b) {
    const aNum = NUMERIC_ID_REGEX.test(a);
    const bNum = NUMERIC_ID_REGEX.test(b);

    if (aNum && bNum) {
        const diff = Number(a) - Number(b);
        return diff === 0 ? 0 : diff < 0 ? -1 : 1;
    }
    if (aNum && !bNum) return -1;
    if (!aNum && bNum) return 1;
    if (a === b) return 0;
    return a < b ? -1 : 1;
}

export function compareSemver(aInput, bInput) {
    const a = typeof aInput === "string" ? parseSemver(aInput) : aInput;
    const b = typeof bInput === "string" ? parseSemver(bInput) : bInput;

    if (a.major !== b.major) return a.major < b.major ? -1 : 1;
    if (a.minor !== b.minor) return a.minor < b.minor ? -1 : 1;
    if (a.patch !== b.patch) return a.patch < b.patch ? -1 : 1;

    const aLen = a.prerelease.length;
    const bLen = b.prerelease.length;

    if (aLen === 0 && bLen === 0) return 0;
    if (aLen > 0 && bLen === 0) return -1;
    if (aLen === 0 && bLen > 0) return 1;

    const minLen = Math.min(aLen, bLen);
    for (let i = 0; i < minLen; i += 1) {
        const cmp = compareIdentifiers(a.prerelease[i], b.prerelease[i]);
        if (cmp !== 0) return cmp;
    }

    if (aLen === bLen) return 0;
    return aLen < bLen ? -1 : 1;
}

export function sortSemver(versions, descending = false) {
    const parsed = versions.map((v) =>
        typeof v === "string" ? parseSemver(v) : v
    );
    parsed.sort((a, b) => (descending ? compareSemver(b, a) : compareSemver(a, b)));
    return parsed;
}

function makePartialVersion(raw) {
    const cleaned = raw.trim().replace(/^v/i, "");
    const [withoutBuild] = cleaned.split("+");
    const hyphenIdx = withoutBuild.indexOf("-");
    const corePart = hyphenIdx === -1 ? withoutBuild : withoutBuild.slice(0, hyphenIdx);
    const prePart = hyphenIdx === -1 ? "" : withoutBuild.slice(hyphenIdx + 1);
    const segments = corePart.split(".");

    if (segments.length < 1 || segments.length > 3) {
        throw new SyntaxError(`Invalid partial version "${raw}".`);
    }

    const isWildcard = (s) => s === undefined || s === "" || s === "*" || s.toLowerCase() === "x";
    const parsePart = (s) => {
        if (isWildcard(s)) return null;
        if (!NUMERIC_ID_REGEX.test(s)) {
            throw new SyntaxError(`Invalid version segment "${s}" in "${raw}".`);
        }
        return Number(s);
    };

    return {
        major: parsePart(segments[0]),
        minor: parsePart(segments[1]),
        patch: parsePart(segments[2]),
        prerelease: prePart ? prePart.split(".") : [],
    };
}

function buildCoreString(major, minor, patch, prerelease = []) {
    const pre = prerelease.length > 0 ? `-${prerelease.join(".")}` : "";
    return `${major}.${minor}.${patch}${pre}`;
}

function expandComparatorToken(token) {
    const trimmed = token.trim();
    if (!trimmed || trimmed === "*" || trimmed.toLowerCase() === "x") {
        return [{ op: ">=", version: parseSemver("0.0.0") }];
    }

    if (trimmed.startsWith("^")) {
        const p = makePartialVersion(trimmed.slice(1));
        if (p.major === null) {
            return [{ op: ">=", version: parseSemver("0.0.0") }];
        }
        const lower = parseSemver(
            buildCoreString(p.major, p.minor ?? 0, p.patch ?? 0, p.prerelease)
        );
        let upper;
        if (p.major > 0) {
            upper = parseSemver(`${p.major + 1}.0.0-0`);
        } else if (p.minor !== null && p.minor > 0) {
            upper = parseSemver(`0.${p.minor + 1}.0-0`);
        } else if (p.patch !== null) {
            upper = parseSemver(`0.0.${p.patch + 1}-0`);
        } else if (p.minor === 0) {
            upper = parseSemver("0.1.0-0");
        } else {
            upper = parseSemver("1.0.0-0");
        }
        return [
            { op: ">=", version: lower },
            { op: "<", version: upper },
        ];
    }

    if (trimmed.startsWith("~")) {
        const p = makePartialVersion(trimmed.slice(1));
        if (p.major === null) {
            return [{ op: ">=", version: parseSemver("0.0.0") }];
        }
        const lower = parseSemver(
            buildCoreString(p.major, p.minor ?? 0, p.patch ?? 0, p.prerelease)
        );
        const upper =
            p.minor === null
                ? parseSemver(`${p.major + 1}.0.0-0`)
                : parseSemver(`${p.major}.${p.minor + 1}.0-0`);
        return [
            { op: ">=", version: lower },
            { op: "<", version: upper },
        ];
    }

    const opMatch = trimmed.match(/^(>=|<=|>|<|=)?\s*(.+)$/);
    if (!opMatch) {
        throw new SyntaxError(`Unrecognized comparator token "${token}".`);
    }

    const op = opMatch[1] || "=";
    const p = makePartialVersion(opMatch[2]);

    if (p.major === null) {
        return [{ op: ">=", version: parseSemver("0.0.0") }];
    }

    if (op === "=") {
        if (p.minor === null) {
            return [
                { op: ">=", version: parseSemver(`${p.major}.0.0`) },
                { op: "<", version: parseSemver(`${p.major + 1}.0.0-0`) },
            ];
        }
        if (p.patch === null) {
            return [
                { op: ">=", version: parseSemver(`${p.major}.${p.minor}.0`) },
                { op: "<", version: parseSemver(`${p.major}.${p.minor + 1}.0-0`) },
            ];
        }
        return [{ op: "=", version: parseSemver(buildCoreString(p.major, p.minor, p.patch, p.prerelease)) }];
    }

    const resolved = parseSemver(
        buildCoreString(p.major, p.minor ?? 0, p.patch ?? 0, p.prerelease)
    );
    return [{ op, version: resolved }];
}

export function parseRange(rangeStr) {
    if (typeof rangeStr !== "string") {
        throw new TypeError("SemVer range must be a string.");
    }

    const trimmed = rangeStr.trim();
    if (!trimmed || trimmed === "*") {
        return [[{ op: ">=", version: parseSemver("0.0.0") }]];
    }

    const orClauses = trimmed.split("||").map((part) => part.trim());
    if (orClauses.some((c) => c === "")) {
        throw new SyntaxError(`Malformed OR clause in range "${rangeStr}".`);
    }

    return orClauses.map((clause) => {
        const hyphenMatch = clause.match(/^(\S+)\s+-\s+(\S+)$/);
        if (hyphenMatch) {
            const lowP = makePartialVersion(hyphenMatch[1]);
            const highP = makePartialVersion(hyphenMatch[2]);
            const comparators = [];

            if (lowP.major !== null) {
                comparators.push({
                    op: ">=",
                    version: parseSemver(
                        buildCoreString(lowP.major, lowP.minor ?? 0, lowP.patch ?? 0, lowP.prerelease)
                    ),
                });
            }
            if (highP.major !== null) {
                if (highP.minor === null) {
                    comparators.push({ op: "<", version: parseSemver(`${highP.major + 1}.0.0-0`) });
                } else if (highP.patch === null) {
                    comparators.push({
                        op: "<",
                        version: parseSemver(`${highP.major}.${highP.minor + 1}.0-0`),
                    });
                } else {
                    comparators.push({
                        op: "<=",
                        version: parseSemver(
                            buildCoreString(highP.major, highP.minor, highP.patch, highP.prerelease)
                        ),
                    });
                }
            }
            return comparators;
        }

        const tokens = clause
            .replace(/(>=|<=|>|<|=|\^|~)\s+/g, "$1")
            .split(/\s+/)
            .filter(Boolean);

        const comparators = [];
        for (const token of tokens) {
            comparators.push(...expandComparatorToken(token));
        }
        return comparators;
    });
}

function testComparator(version, comparator) {
    const cmp = compareSemver(version, comparator.version);
    switch (comparator.op) {
        case "=":
            return cmp === 0;
        case ">":
            return cmp > 0;
        case ">=":
            return cmp >= 0;
        case "<":
            return cmp < 0;
        case "<=":
            return cmp <= 0;
        default:
            return false;
    }
}

export function satisfiesRange(versionInput, rangeInput, options = {}) {
    const version = typeof versionInput === "string" ? parseSemver(versionInput) : versionInput;
    const clauses = typeof rangeInput === "string" ? parseRange(rangeInput) : rangeInput;
    const includePrerelease = Boolean(options.includePrerelease);

    return clauses.some((comparatorSet) => {
        const allMatch = comparatorSet.every((comp) => testComparator(version, comp));
        if (!allMatch) return false;

        if (!version.hasPrerelease || includePrerelease) {
            return true;
        }

        return comparatorSet.some(
            (comp) =>
                comp.version.hasPrerelease &&
                comp.version.major === version.major &&
                comp.version.minor === version.minor &&
                comp.version.patch === version.patch
        );
    });
}

export function resolveRangeCandidates(rangeStr, candidates, options = {}) {
    const clauses = parseRange(rangeStr);
    const evaluated = candidates.map((raw) => {
        try {
            const parsed = parseSemver(raw);
            const matched = satisfiesRange(parsed, clauses, options);
            return {
                raw: raw.trim(),
                parsed,
                valid: true,
                matched,
                error: null,
            };
        } catch (err) {
            return {
                raw: raw.trim(),
                parsed: null,
                valid: false,
                matched: false,
                error: err.message,
            };
        }
    });

    const matching = evaluated
        .filter((item) => item.valid && item.matched)
        .sort((a, b) => compareSemver(b.parsed, a.parsed));

    return {
        range: rangeStr.trim(),
        clauses,
        evaluated,
        highestMatch: matching.length > 0 ? matching[0].parsed : null,
        matchCount: matching.length,
    };
}
const IPV4_MAX = (1n << 32n) - 1n;
const IPV6_MAX = (1n << 128n) - 1n;

export function parseIpv4ToBigInt(ipStr) {
    if (typeof ipStr !== "string" || !ipStr.trim()) {
        throw new TypeError("IPv4 address must be a non-empty string.");
    }
    const parts = ipStr.trim().split(".");
    if (parts.length !== 4) {
        throw new SyntaxError(`Invalid IPv4 address "${ipStr}": expected 4 octets.`);
    }

    let value = 0n;
    for (let i = 0; i < 4; i += 1) {
        const token = parts[i];
        if (!/^\d{1,3}$/.test(token)) {
            throw new SyntaxError(`Invalid IPv4 octet "${token}" in "${ipStr}".`);
        }
        if (token.length > 1 && token.startsWith("0")) {
            throw new SyntaxError(`Leading zeros are disallowed in IPv4 octet "${token}".`);
        }
        const octet = Number(token);
        if (octet < 0 || octet > 255) {
            throw new RangeError(`IPv4 octet ${octet} out of range (0-255).`);
        }
        value = (value << 8n) | BigInt(octet);
    }
    return value;
}

export function formatBigIntToIpv4(value) {
    if (typeof value !== "bigint" || value < 0n || value > IPV4_MAX) {
        throw new RangeError("IPv4 BigInt value must be between 0 and 2^32 - 1.");
    }
    const octets = [
        Number((value >> 24n) & 0xffn),
        Number((value >> 16n) & 0xffn),
        Number((value >> 8n) & 0xffn),
        Number(value & 0xffn),
    ];
    return octets.join(".");
}

export function parseIpv6ToBigInt(ipStr) {
    if (typeof ipStr !== "string" || !ipStr.trim()) {
        throw new TypeError("IPv6 address must be a non-empty string.");
    }

    let input = ipStr.trim().toLowerCase();
    const zoneIdx = input.indexOf("%");
    if (zoneIdx !== -1) {
        input = input.slice(0, zoneIdx);
    }

    if (input.includes(".")) {
        const lastColon = input.lastIndexOf(":");
        if (lastColon === -1) {
            throw new SyntaxError(`Malformed IPv4-mapped IPv6 address "${ipStr}".`);
        }
        const ipv4Part = input.slice(lastColon + 1);
        const v4Big = parseIpv4ToBigInt(ipv4Part);
        const highHex = Number((v4Big >> 16n) & 0xffffn).toString(16);
        const lowHex = Number(v4Big & 0xffffn).toString(16);
        input = `${input.slice(0, lastColon)}:${highHex}:${lowHex}`;
    }

    const doubleColonParts = input.split("::");
    if (doubleColonParts.length > 2) {
        throw new SyntaxError(`Invalid IPv6 address "${ipStr}": multiple "::" compressions.`);
    }

    let groups = [];
    if (doubleColonParts.length === 2) {
        const leftGroups = doubleColonParts[0] ? doubleColonParts[0].split(":") : [];
        const rightGroups = doubleColonParts[1] ? doubleColonParts[1].split(":") : [];
        const missingCount = 8 - (leftGroups.length + rightGroups.length);
        if (missingCount < 1) {
            throw new SyntaxError(`Invalid IPv6 "::" expansion in "${ipStr}".`);
        }
        groups = [
            ...leftGroups,
            ...Array(missingCount).fill("0"),
            ...rightGroups,
        ];
    } else {
        groups = input.split(":");
    }

    if (groups.length !== 8) {
        throw new SyntaxError(`Invalid IPv6 address "${ipStr}": expected 8 hextets.`);
    }

    let value = 0n;
    for (const hexGroup of groups) {
        if (!/^[0-9a-f]{1,4}$/.test(hexGroup)) {
            throw new SyntaxError(`Invalid IPv6 hextet "${hexGroup}" in "${ipStr}".`);
        }
        value = (value << 16n) | BigInt(parseInt(hexGroup, 16));
    }

    return value;
}

export function formatBigIntToIpv6(value, compress = true) {
    if (typeof value !== "bigint" || value < 0n || value > IPV6_MAX) {
        throw new RangeError("IPv6 BigInt value must be between 0 and 2^128 - 1.");
    }

    const hextets = new Array(8);
    for (let i = 0; i < 8; i += 1) {
        const shift = BigInt((7 - i) * 16);
        hextets[i] = Number((value >> shift) & 0xffffn).toString(16);
    }

    if (!compress) {
        return hextets.map((h) => h.padStart(4, "0")).join(":");
    }

    let bestStart = -1;
    let bestLen = 0;
    let currStart = -1;
    let currLen = 0;

    for (let i = 0; i < 8; i += 1) {
        if (hextets[i] === "0") {
            if (currStart === -1) {
                currStart = i;
                currLen = 1;
            } else {
                currLen += 1;
            }
            if (currLen > bestLen) {
                bestStart = currStart;
                bestLen = currLen;
            }
        } else {
            currStart = -1;
            currLen = 0;
        }
    }

    if (bestLen >= 2) {
        const left = hextets.slice(0, bestStart).join(":");
        const right = hextets.slice(bestStart + bestLen).join(":");
        return `${left}::${right}`;
    }

    return hextets.join(":");
}

export function detectIpVersion(ipOrCidr) {
    const hostPart = String(ipOrCidr || "").trim().split("/")[0];
    if (hostPart.includes(":")) return 6;
    if (hostPart.includes(".")) return 4;
    throw new SyntaxError(`Unable to determine IP version for "${ipOrCidr}".`);
}

export function prefixToMaskBigInt(prefix, version = 4) {
    const bits = version === 6 ? 128 : 32;
    const p = Number(prefix);
    if (!Number.isInteger(p) || p < 0 || p > bits) {
        throw new RangeError(`Invalid IPv${version} prefix /${String(prefix)}: expected 0..${bits}.`);
    }
    if (p === 0) return 0n;
    const maxVal = version === 6 ? IPV6_MAX : IPV4_MAX;
    return (maxVal << BigInt(bits - p)) & maxVal;
}

export function computeWildcardMaskBigInt(prefix, version = 4) {
    const maxVal = version === 6 ? IPV6_MAX : IPV4_MAX;
    const mask = prefixToMaskBigInt(prefix, version);
    return maxVal ^ mask;
}

export function formatBitmaskGroups(value, version = 4, prefix = null) {
    const totalBits = version === 6 ? 128 : 32;
    const bin = value.toString(2).padStart(totalBits, "0");
    if (version === 4) {
        return [
            bin.slice(0, 8),
            bin.slice(8, 16),
            bin.slice(16, 24),
            bin.slice(24, 32),
        ].join(".");
    }
    const chunks = [];
    for (let i = 0; i < 128; i += 16) {
        chunks.push(bin.slice(i, i + 16));
    }
    if (prefix !== null && prefix >= 0 && prefix <= 128) {
        return `${bin.slice(0, prefix)} | ${bin.slice(prefix)}`;
    }
    return chunks.join(":");
}

export function analyzeCidr(cidrInput) {
    if (typeof cidrInput !== "string" || !cidrInput.trim()) {
        throw new TypeError("CIDR block input cannot be empty.");
    }

    const trimmed = cidrInput.trim();
    const slashParts = trimmed.split("/");
    if (slashParts.length !== 2 || !slashParts[0] || !slashParts[1]) {
        throw new SyntaxError(`Invalid CIDR notation "${cidrInput}": expected "address/prefix".`);
    }

    const [rawAddress, rawPrefix] = slashParts;
    if (!/^\d{1,3}$/.test(rawPrefix.trim())) {
        throw new SyntaxError(`Invalid CIDR prefix "/${rawPrefix}".`);
    }

    const version = detectIpVersion(rawAddress);
    const totalBits = version === 6 ? 128 : 32;
    const prefix = Number(rawPrefix.trim());
    const maxVal = version === 6 ? IPV6_MAX : IPV4_MAX;

    const ipInt =
        version === 6 ? parseIpv6ToBigInt(rawAddress) : parseIpv4ToBigInt(rawAddress);
    const netmaskInt = prefixToMaskBigInt(prefix, version);
    const wildcardInt = computeWildcardMaskBigInt(prefix, version);
    const networkInt = ipInt & netmaskInt;
    const broadcastInt = networkInt | wildcardInt;

    const hostBits = totalBits - prefix;
    const totalAddresses = 1n << BigInt(hostBits);

    let usableHosts;
    let firstUsableInt;
    let lastUsableInt;

    if (version === 4) {
        if (prefix === 32) {
            usableHosts = 1n;
            firstUsableInt = networkInt;
            lastUsableInt = networkInt;
        } else if (prefix === 31) {
            usableHosts = 2n;
            firstUsableInt = networkInt;
            lastUsableInt = broadcastInt;
        } else {
            usableHosts = totalAddresses - 2n;
            firstUsableInt = networkInt + 1n;
            lastUsableInt = broadcastInt - 1n;
        }
    } else {
        usableHosts = totalAddresses;
        firstUsableInt = networkInt;
        lastUsableInt = broadcastInt;
    }

    const formatFn = version === 6 ? formatBigIntToIpv6 : formatBigIntToIpv4;

    return {
        version,
        inputAddress: formatFn(ipInt),
        prefix,
        hostBits,
        cidrNotation: `${formatFn(networkInt)}/${prefix}`,
        networkAddress: formatFn(networkInt),
        broadcastAddress: version === 4 ? formatFn(broadcastInt) : "N/A (IPv6 uses Multicast)",
        lastAddress: formatFn(broadcastInt),
        netmask: version === 4 ? formatFn(netmaskInt) : `/${prefix}`,
        wildcardMask: formatFn(wildcardInt),
        firstUsable: formatFn(firstUsableInt),
        lastUsable: formatFn(lastUsableInt),
        totalAddresses: totalAddresses.toString(),
        usableHosts: usableHosts.toString(),
        networkInt,
        broadcastInt,
        netmaskInt,
        wildcardInt,
        binaryAddress: formatBitmaskGroups(ipInt, version, prefix),
        binaryMask: formatBitmaskGroups(netmaskInt, version),
        isCanonicalNetwork: ipInt === networkInt,
        maxVal,
    };
}

export function isIpInCidr(ipAddress, cidrInput) {
    const block = analyzeCidr(cidrInput);
    const ipVersion = detectIpVersion(ipAddress);
    if (ipVersion !== block.version) {
        return false;
    }
    const ipInt =
        ipVersion === 6 ? parseIpv6ToBigInt(ipAddress) : parseIpv4ToBigInt(ipAddress);
    return (ipInt & block.netmaskInt) === block.networkInt;
}

export function splitEqualSubnets(cidrInput, newPrefix) {
    const parent = analyzeCidr(cidrInput);
    const maxPrefix = parent.version === 6 ? 128 : 32;
    const targetPrefix = Number(newPrefix);

    if (!Number.isInteger(targetPrefix) || targetPrefix < parent.prefix || targetPrefix > maxPrefix) {
        throw new RangeError(
            `Target prefix /${String(newPrefix)} must be between /${parent.prefix} and /${maxPrefix}.`
        );
    }

    const borrowedBits = targetPrefix - parent.prefix;
    if (borrowedBits > 12) {
        throw new RangeError(
            `Splitting ${borrowedBits} bits generates ${2 ** borrowedBits} subnets; cap is 12 bits (4,096 subnets).`
        );
    }

    const count = 1 << borrowedBits;
    const stepSize = 1n << BigInt(maxPrefix - targetPrefix);
    const formatFn = parent.version === 6 ? formatBigIntToIpv6 : formatBigIntToIpv4;
    const subnets = [];

    for (let i = 0; i < count; i += 1) {
        const netStart = parent.networkInt + BigInt(i) * stepSize;
        subnets.push(analyzeCidr(`${formatFn(netStart)}/${targetPrefix}`));
    }

    return subnets;
}

export function allocateVlsmSubnets(cidrInput, hostRequirements) {
    const parent = analyzeCidr(cidrInput);
    if (parent.version !== 4) {
        throw new Error("VLSM host-count allocation is supported for IPv4 supernets.");
    }
    if (!Array.isArray(hostRequirements) || hostRequirements.length === 0) {
        throw new Error("Provide at least one subnet host requirement.");
    }

    const normalizedReqs = hostRequirements.map((req, idx) => {
        const hosts = Math.floor(Number(req.hosts));
        if (!Number.isInteger(hosts) || hosts < 1) {
            throw new RangeError(`Invalid host count "${String(req.hosts)}" at item ${idx + 1}.`);
        }
        const label = String(req.name || `Subnet ${idx + 1}`).trim();
        let hostBits = 0;
        while (true) {
            const prefixCandidate = 32 - hostBits;
            const capacity =
                prefixCandidate === 32
                    ? 1
                    : prefixCandidate === 31
                        ? 2
                        : 2 ** hostBits - 2;
            if (capacity >= hosts) {
                break;
            }
            hostBits += 1;
        }

        return {
            originalIndex: idx,
            name: label,
            requestedHosts: hosts,
            assignedPrefix: 32 - hostBits,
            blockSize: 1n << BigInt(hostBits),
        };
    });

    const sorted = [...normalizedReqs].sort((a, b) =>
        a.blockSize === b.blockSize
            ? a.originalIndex - b.originalIndex
            : b.blockSize > a.blockSize
                ? 1
                : -1
    );

    let cursor = parent.networkInt;
    const allocated = [];

    for (const item of sorted) {
        const remainder = cursor % item.blockSize;
        if (remainder !== 0n) {
            cursor += item.blockSize - remainder;
        }

        const blockEnd = cursor + item.blockSize - 1n;
        if (blockEnd > parent.broadcastInt) {
            throw new RangeError(
                `Supernet ${parent.cidrNotation} exhausted while allocating "${item.name}" (${item.requestedHosts} hosts).`
            );
        }

        const info = analyzeCidr(`${formatBigIntToIpv4(cursor)}/${item.assignedPrefix}`);
        allocated.push({
            name: item.name,
            requestedHosts: item.requestedHosts,
            usableCapacity: Number(info.usableHosts),
            cidrNotation: info.cidrNotation,
            networkAddress: info.networkAddress,
            firstUsable: info.firstUsable,
            lastUsable: info.lastUsable,
            broadcastAddress: info.broadcastAddress,
            netmask: info.netmask,
            wildcardMask: info.wildcardMask,
        });

        cursor = blockEnd + 1n;
    }

    return allocated;
}
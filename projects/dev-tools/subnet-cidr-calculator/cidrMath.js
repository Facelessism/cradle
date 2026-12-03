export function ipv4ToInt(ip) {
    if (typeof ip !== "string") {
        throw new TypeError("IPv4 address must be a string.");
    }
    const trimmed = ip.trim();
    const parts = trimmed.split(".");
    if (parts.length !== 4) {
        throw new RangeError(`Invalid IPv4 address "${ip}": expected 4 octets.`);
    }

    let value = 0;
    for (let i = 0; i < 4; i += 1) {
        const part = parts[i];
        if (!/^\d+$/.test(part) || (part.length > 1 && part.startsWith("0"))) {
            throw new RangeError(`Invalid octet "${part}" in IPv4 address "${ip}".`);
        }
        const octet = Number(part);
        if (octet < 0 || octet > 255) {
            throw new RangeError(`Octet ${octet} out of bounds (0-255) in "${ip}".`);
        }
        value = ((value << 8) | octet) >>> 0;
    }

    return value >>> 0;
}

export function intToIpv4(intVal) {
    const unsigned = intVal >>> 0;
    return [
        (unsigned >>> 24) & 0xff,
        (unsigned >>> 16) & 0xff,
        (unsigned >>> 8) & 0xff,
        unsigned & 0xff,
    ].join(".");
}

export function intToIpv4Binary(intVal) {
    const unsigned = intVal >>> 0;
    return [
        ((unsigned >>> 24) & 0xff).toString(2).padStart(8, "0"),
        ((unsigned >>> 16) & 0xff).toString(2).padStart(8, "0"),
        ((unsigned >>> 8) & 0xff).toString(2).padStart(8, "0"),
        (unsigned & 0xff).toString(2).padStart(8, "0"),
    ].join(".");
}

export function prefixToIpv4Mask(prefix) {
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
        throw new RangeError(`Invalid IPv4 prefix /${String(prefix)}: must be 0-32.`);
    }
    if (prefix === 0) return 0 >>> 0;
    return ((0xffffffff << (32 - prefix)) >>> 0);
}

export function calculateIpv4Subnet(cidrInput) {
    if (typeof cidrInput !== "string" || !cidrInput.trim()) {
        throw new Error("CIDR input must be a non-empty string.");
    }

    const parts = cidrInput.trim().split("/");
    if (parts.length !== 2 || !/^\d+$/.test(parts[1].trim())) {
        throw new Error(`Invalid IPv4 CIDR "${cidrInput}": expected format a.b.c.d/prefix.`);
    }

    const ipInt = ipv4ToInt(parts[0]);
    const prefix = Number(parts[1].trim());
    const maskInt = prefixToIpv4Mask(prefix);
    const wildcardInt = (~maskInt) >>> 0;
    const networkInt = (ipInt & maskInt) >>> 0;
    const broadcastInt = (networkInt | wildcardInt) >>> 0;

    const totalAddresses = 2n ** BigInt(32 - prefix);
    let usableHosts;
    let firstHostInt;
    let lastHostInt;
    let routeType;

    if (prefix === 32) {
        usableHosts = 1n;
        firstHostInt = networkInt;
        lastHostInt = networkInt;
        routeType = "Single-Host Route (/32)";
    } else if (prefix === 31) {
        usableHosts = 2n;
        firstHostInt = networkInt;
        lastHostInt = broadcastInt;
        routeType = "RFC 3021 Point-to-Point Link (/31)";
    } else {
        usableHosts = totalAddresses - 2n;
        firstHostInt = (networkInt + 1) >>> 0;
        lastHostInt = (broadcastInt - 1) >>> 0;
        routeType = "Standard Subnet";
    }

    return {
        version: 4,
        cidr: `${intToIpv4(networkInt)}/${prefix}`,
        inputAddress: intToIpv4(ipInt),
        prefix,
        routeType,
        networkAddress: intToIpv4(networkInt),
        broadcastAddress: prefix === 31 ? "N/A (Point-to-Point)" : intToIpv4(broadcastInt),
        rawBroadcastAddress: intToIpv4(broadcastInt),
        subnetMask: intToIpv4(maskInt),
        wildcardMask: intToIpv4(wildcardInt),
        firstUsable: intToIpv4(firstHostInt),
        lastUsable: intToIpv4(lastHostInt),
        totalAddresses: totalAddresses.toString(),
        usableHosts: usableHosts.toString(),
        binary: {
            address: intToIpv4Binary(ipInt),
            network: intToIpv4Binary(networkInt),
            mask: intToIpv4Binary(maskInt),
        },
        ints: {
            ipInt,
            networkInt,
            broadcastInt,
            maskInt,
        },
    };
}

export function splitIpv4Subnet(cidrInput, targetPrefix) {
    const base = calculateIpv4Subnet(cidrInput);
    if (!Number.isInteger(targetPrefix) || targetPrefix < base.prefix || targetPrefix > 32) {
        throw new RangeError(
            `Target prefix /${targetPrefix} must be an integer between /${base.prefix} and /32.`
        );
    }

    const splitDepth = targetPrefix - base.prefix;
    if (splitDepth > 8) {
        throw new RangeError("Subnet split tree supports up to 8 prefix levels (256 child subnets).");
    }

    const childCount = 1 << splitDepth;
    const blockSize = 2 ** (32 - targetPrefix);
    const children = [];

    for (let i = 0; i < childCount; i += 1) {
        const childNetInt = (base.ints.networkInt + i * blockSize) >>> 0;
        const childCidr = `${intToIpv4(childNetInt)}/${targetPrefix}`;
        children.push(calculateIpv4Subnet(childCidr));
    }

    return children;
}

const IPV6_MAX = (1n << 128n) - 1n;

export function ipv6ToBigInt(ip) {
    if (typeof ip !== "string" || !ip.trim()) {
        throw new TypeError("IPv6 address must be a non-empty string.");
    }

    const trimmed = ip.trim().toLowerCase();
    if (trimmed.includes(":::")) {
        throw new RangeError(`Invalid IPv6 address "${ip}": triple colon.`);
    }

    const doubleColonParts = trimmed.split("::");
    if (doubleColonParts.length > 2) {
        throw new RangeError(`Invalid IPv6 address "${ip}": multiple "::" compressions.`);
    }

    let groups = [];
    if (doubleColonParts.length === 2) {
        const left = doubleColonParts[0] ? doubleColonParts[0].split(":") : [];
        const right = doubleColonParts[1] ? doubleColonParts[1].split(":") : [];
        const missing = 8 - (left.length + right.length);
        if (missing < 1) {
            throw new RangeError(`Invalid IPv6 compression in "${ip}".`);
        }
        groups = [...left, ...Array(missing).fill("0"), ...right];
    } else {
        groups = trimmed.split(":");
    }

    if (groups.length !== 8) {
        throw new RangeError(`Invalid IPv6 address "${ip}": expected 8 hextets.`);
    }

    let result = 0n;
    for (const group of groups) {
        if (!/^[0-9a-f]{1,4}$/.test(group)) {
            throw new RangeError(`Invalid hextet "${group}" in IPv6 address "${ip}".`);
        }
        result = (result << 16n) | BigInt(parseInt(group, 16));
    }

    return result;
}

export function bigIntToIpv6(value) {
    if (typeof value !== "bigint" || value < 0n || value > IPV6_MAX) {
        throw new RangeError("IPv6 BigInt out of 128-bit range.");
    }

    const hextets = [];
    for (let i = 7; i >= 0; i -= 1) {
        const part = Number((value >> BigInt(i * 16)) & 0xffffn);
        hextets.push(part.toString(16));
    }

    let bestStart = -1;
    let bestLen = 0;
    let curStart = -1;
    let curLen = 0;

    for (let i = 0; i < 8; i += 1) {
        if (hextets[i] === "0") {
            if (curStart === -1) curStart = i;
            curLen += 1;
            if (curLen > bestLen) {
                bestStart = curStart;
                bestLen = curLen;
            }
        } else {
            curStart = -1;
            curLen = 0;
        }
    }

    if (bestLen >= 2) {
        const left = hextets.slice(0, bestStart).join(":");
        const right = hextets.slice(bestStart + bestLen).join(":");
        return `${left}::${right}`;
    }

    return hextets.join(":");
}

export function bigIntToIpv6Expanded(value) {
    const hextets = [];
    for (let i = 7; i >= 0; i -= 1) {
        const part = Number((value >> BigInt(i * 16)) & 0xffffn);
        hextets.push(part.toString(16).padStart(4, "0"));
    }
    return hextets.join(":");
}

export function calculateIpv6Subnet(cidrInput) {
    if (typeof cidrInput !== "string" || !cidrInput.trim()) {
        throw new Error("IPv6 CIDR input must be a non-empty string.");
    }

    const parts = cidrInput.trim().split("/");
    if (parts.length !== 2 || !/^\d+$/.test(parts[1].trim())) {
        throw new Error(`Invalid IPv6 CIDR "${cidrInput}": expected format addr/prefix.`);
    }

    const ipVal = ipv6ToBigInt(parts[0]);
    const prefix = Number(parts[1].trim());
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 128) {
        throw new RangeError(`Invalid IPv6 prefix /${prefix}: must be 0-128.`);
    }

    const hostBits = BigInt(128 - prefix);
    const hostMask = hostBits === 128n ? IPV6_MAX : (1n << hostBits) - 1n;
    const networkMask = IPV6_MAX ^ hostMask;

    const networkVal = ipVal & networkMask;
    const lastVal = networkVal | hostMask;
    const totalAddresses = 1n << hostBits;

    return {
        version: 6,
        cidr: `${bigIntToIpv6(networkVal)}/${prefix}`,
        inputAddress: bigIntToIpv6(ipVal),
        expandedAddress: bigIntToIpv6Expanded(networkVal),
        prefix,
        routeType: prefix === 128 ? "Single-Host Route (/128)" : "IPv6 Prefix Block",
        networkAddress: bigIntToIpv6(networkVal),
        firstUsable: bigIntToIpv6(networkVal),
        lastUsable: bigIntToIpv6(lastVal),
        totalAddresses: totalAddresses.toString(),
        usableHosts: totalAddresses.toString(),
        bigints: {
            ipVal,
            networkVal,
            lastVal,
            networkMask,
        },
    };
}

export function splitIpv6Subnet(cidrInput, targetPrefix) {
    const base = calculateIpv6Subnet(cidrInput);
    if (!Number.isInteger(targetPrefix) || targetPrefix < base.prefix || targetPrefix > 128) {
        throw new RangeError(
            `Target prefix /${targetPrefix} must be an integer between /${base.prefix} and /128.`
        );
    }

    const splitDepth = targetPrefix - base.prefix;
    if (splitDepth > 8) {
        throw new RangeError("Subnet split tree supports up to 8 prefix levels (256 child subnets).");
    }

    const childCount = 1 << splitDepth;
    const blockSize = 1n << BigInt(128 - targetPrefix);
    const children = [];

    for (let i = 0; i < childCount; i += 1) {
        const childNetVal = base.bigints.networkVal + BigInt(i) * blockSize;
        const childCidr = `${bigIntToIpv6(childNetVal)}/${targetPrefix}`;
        children.push(calculateIpv6Subnet(childCidr));
    }

    return children;
}

export function calculateSubnet(cidrInput) {
    if (typeof cidrInput !== "string" || !cidrInput.trim()) {
        throw new Error("CIDR notation cannot be empty.");
    }
    return cidrInput.includes(":")
        ? calculateIpv6Subnet(cidrInput)
        : calculateIpv4Subnet(cidrInput);
}
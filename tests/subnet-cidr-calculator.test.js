import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    ipv4ToInt,
    intToIpv4,
    calculateIpv4Subnet,
    splitIpv4Subnet,
    calculateIpv6Subnet,
    splitIpv6Subnet,
} from "../projects/dev-tools/subnet-cidr-calculator/cidrMath.js";

describe("Subnet & CIDR Calculator — cidrMath.js", () => {
    it("computes standard IPv4 subnets using unsigned 32-bit bitwise operations", () => {
        const subnet = calculateIpv4Subnet("192.168.10.45/24");

        assert.equal(subnet.networkAddress, "192.168.10.0");
        assert.equal(subnet.broadcastAddress, "192.168.10.255");
        assert.equal(subnet.subnetMask, "255.255.255.0");
        assert.equal(subnet.wildcardMask, "0.0.0.255");
        assert.equal(subnet.firstUsable, "192.168.10.1");
        assert.equal(subnet.lastUsable, "192.168.10.254");
        assert.equal(subnet.usableHosts, "254");
        assert.equal(subnet.totalAddresses, "256");
    });

    it("handles high-bit unsigned 32-bit IPv4 addresses without signed overflow", () => {
        const rawInt = ipv4ToInt("255.255.255.250");
        assert.equal(rawInt, 4294967290);
        assert.equal(intToIpv4(rawInt), "255.255.255.250");

        const subnet = calculateIpv4Subnet("224.0.0.0/4");
        assert.equal(subnet.networkAddress, "224.0.0.0");
        assert.equal(subnet.broadcastAddress, "239.255.255.255");
    });

    it("supports /31 RFC 3021 point-to-point links with 2 usable endpoints", () => {
        const p2p = calculateIpv4Subnet("10.255.255.2/31");

        assert.equal(p2p.networkAddress, "10.255.255.2");
        assert.equal(p2p.firstUsable, "10.255.255.2");
        assert.equal(p2p.lastUsable, "10.255.255.3");
        assert.equal(p2p.usableHosts, "2");
        assert.equal(p2p.totalAddresses, "2");
        assert.match(p2p.routeType, /Point-to-Point/i);
    });

    it("supports /32 single-host routes accurately", () => {
        const hostRoute = calculateIpv4Subnet("203.0.113.42/32");

        assert.equal(hostRoute.networkAddress, "203.0.113.42");
        assert.equal(hostRoute.broadcastAddress, "203.0.113.42");
        assert.equal(hostRoute.subnetMask, "255.255.255.255");
        assert.equal(hostRoute.wildcardMask, "0.0.0.0");
        assert.equal(hostRoute.firstUsable, "203.0.113.42");
        assert.equal(hostRoute.lastUsable, "203.0.113.42");
        assert.equal(hostRoute.usableHosts, "1");
        assert.equal(hostRoute.totalAddresses, "1");
        assert.match(hostRoute.routeType, /Single-Host/i);
    });

    it("rejects invalid octets, leading zeros, malformed addresses, and out-of-range prefixes", () => {
        assert.throws(() => calculateIpv4Subnet("256.10.0.1/24"), /out of bounds/i);
        assert.throws(() => calculateIpv4Subnet("192.168.1.-1/24"), /Invalid octet/i);
        assert.throws(() => calculateIpv4Subnet("192.168.01.1/24"), /Invalid octet/i);
        assert.throws(() => calculateIpv4Subnet("192.168.1/24"), /expected 4 octets/i);
        assert.throws(() => calculateIpv4Subnet("192.168.1.1.5/24"), /expected 4 octets/i);
        assert.throws(() => calculateIpv4Subnet("192.168.1.1/33"), /Invalid IPv4 prefix/i);
    });

    it("subdivides IPv4 and IPv6 blocks into child subnet trees", () => {
        const ipv4Children = splitIpv4Subnet("192.168.1.0/24", 26);
        assert.equal(ipv4Children.length, 4);
        assert.deepEqual(
            ipv4Children.map((c) => c.cidr),
            [
                "192.168.1.0/26",
                "192.168.1.64/26",
                "192.168.1.128/26",
                "192.168.1.192/26",
            ]
        );

        const ipv6Info = calculateIpv6Subnet("2001:db8:abcd:0012::1/64");
        assert.equal(ipv6Info.networkAddress, "2001:db8:abcd:12::");
        assert.equal(ipv6Info.totalAddresses, "18446744073709551616");

        const ipv6Children = splitIpv6Subnet("2001:db8:abcd::/48", 50);
        assert.equal(ipv6Children.length, 4);
        assert.equal(ipv6Children[1].cidr, "2001:db8:abcd:4000::/50");
    });
});
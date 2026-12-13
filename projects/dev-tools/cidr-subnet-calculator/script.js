import {
    analyzeCidr,
    isIpInCidr,
    splitEqualSubnets,
    allocateVlsmSubnets,
} from "./subnetMath.js";

function parseVlsmInput(raw) {
    const entries = raw
        .split(/[\r\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

    if (entries.length === 0) {
        throw new Error("Enter at least one host requirement.");
    }

    return entries.map((token, idx) => {
        const colonIdx = token.indexOf(":");
        if (colonIdx !== -1) {
            const name = token.slice(0, colonIdx).trim() || `Subnet ${idx + 1}`;
            const hosts = Number(token.slice(colonIdx + 1).trim());
            return { name, hosts };
        }
        return {
            name: `Subnet ${idx + 1}`,
            hosts: Number(token),
        };
    });
}

function renderSubnetsTable(container, headers, rows) {
    container.replaceChildren();
    if (!rows.length) return;

    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const headTr = document.createElement("tr");
    for (const h of headers) {
        const th = document.createElement("th");
        th.textContent = h;
        headTr.appendChild(th);
    }
    thead.appendChild(headTr);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const rowCells of rows) {
        const tr = document.createElement("tr");
        for (const val of rowCells) {
            const td = document.createElement("td");
            td.textContent = String(val);
            tr.appendChild(td);
        }
        tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    container.appendChild(table);
}

function init() {
    const cidrInput = document.getElementById("cidr-input");
    const statusBanner = document.getElementById("cidr-status");
    const metricsGrid = document.getElementById("cidr-metrics");
    const binAddressEl = document.getElementById("bin-address");
    const binMaskEl = document.getElementById("bin-mask");
    const checkIpInput = document.getElementById("check-ip-input");
    const membershipBadge = document.getElementById("membership-badge");
    const splitPrefixInput = document.getElementById("split-prefix-input");
    const runSplitBtn = document.getElementById("run-split-btn");
    const equalSubnetsWrap = document.getElementById("equal-subnets-wrap");
    const vlsmInput = document.getElementById("vlsm-input");
    const runVlsmBtn = document.getElementById("run-vlsm-btn");
    const vlsmErrorEl = document.getElementById("vlsm-error");
    const vlsmTableWrap = document.getElementById("vlsm-table-wrap");
    const presetBtns = document.querySelectorAll(".chip[data-cidr]");

    if (!cidrInput || !metricsGrid || !statusBanner) return;

    let currentBlock = null;

    function updateMembershipCheck() {
        if (!currentBlock || !checkIpInput || !membershipBadge) return;
        const candidate = checkIpInput.value.trim();
        if (!candidate) {
            membershipBadge.className = "badge";
            membershipBadge.textContent = "Enter IP";
            return;
        }

        try {
            const inside = isIpInCidr(candidate, currentBlock.cidrNotation);
            membershipBadge.className = `badge ${inside ? "is-inside" : "is-outside"}`;
            membershipBadge.textContent = inside ? "Inside Block" : "Outside Block";
        } catch {
            membershipBadge.className = "badge is-outside";
            membershipBadge.textContent = "Invalid IP";
        }
    }

    function runEqualSplit() {
        if (!currentBlock || !equalSubnetsWrap || !splitPrefixInput) return;
        try {
            const subnets = splitEqualSubnets(
                currentBlock.cidrNotation,
                Number(splitPrefixInput.value)
            );
            renderSubnetsTable(
                equalSubnetsWrap,
                ["#", "CIDR Block", "Usable Range", "Usable Hosts"],
                subnets.map((s, idx) => [
                    idx + 1,
                    s.cidrNotation,
                    `${s.firstUsable} – ${s.lastUsable}`,
                    s.usableHosts,
                ])
            );
        } catch (err) {
            equalSubnetsWrap.replaceChildren();
            const note = document.createElement("p");
            note.style.padding = "0.6rem";
            note.style.margin = "0";
            note.textContent = err.message;
            equalSubnetsWrap.appendChild(note);
        }
    }

    function runVlsmAllocation() {
        if (!currentBlock || !vlsmInput || !vlsmTableWrap || !vlsmErrorEl) return;
        try {
            const reqs = parseVlsmInput(vlsmInput.value);
            const allocated = allocateVlsmSubnets(currentBlock.cidrNotation, reqs);
            vlsmErrorEl.hidden = true;
            vlsmErrorEl.textContent = "";

            renderSubnetsTable(
                vlsmTableWrap,
                ["Subnet", "Req / Cap", "CIDR", "Usable Range", "Broadcast"],
                allocated.map((a) => [
                    a.name,
                    `${a.requestedHosts} / ${a.usableCapacity}`,
                    a.cidrNotation,
                    `${a.firstUsable} – ${a.lastUsable}`,
                    a.broadcastAddress,
                ])
            );
        } catch (err) {
            vlsmErrorEl.hidden = false;
            vlsmErrorEl.textContent = err.message;
            vlsmTableWrap.replaceChildren();
        }
    }

    function evaluateCidr() {
        try {
            const info = analyzeCidr(cidrInput.value);
            currentBlock = info;

            statusBanner.classList.remove("is-error");
            statusBanner.textContent = info.isCanonicalNetwork
                ? `IPv${info.version} Canonical Network Block: ${info.cidrNotation}`
                : `IPv${info.version} Host Address inside Network Block: ${info.cidrNotation}`;

            const tiles = [
                ["Canonical CIDR", info.cidrNotation],
                ["Network Address", info.networkAddress],
                ["Broadcast / Last", info.broadcastAddress],
                ["Subnet Mask", info.netmask],
                ["Wildcard Mask", info.wildcardMask],
                ["First Usable Host", info.firstUsable],
                ["Last Usable Host", info.lastUsable],
                ["Usable Host Count", info.usableHosts],
            ];

            metricsGrid.replaceChildren();
            for (const [label, val] of tiles) {
                const tile = document.createElement("div");
                tile.className = "metric-tile";
                const dt = document.createElement("dt");
                dt.textContent = label;
                const dd = document.createElement("dd");
                dd.textContent = val;
                tile.append(dt, dd);
                metricsGrid.appendChild(tile);
            }

            if (binAddressEl) binAddressEl.textContent = info.binaryAddress;
            if (binMaskEl) binMaskEl.textContent = info.binaryMask;

            if (splitPrefixInput) {
                const maxP = info.version === 6 ? 128 : 32;
                const suggested = Math.min(maxP, info.prefix + 2);
                splitPrefixInput.min = String(info.prefix);
                splitPrefixInput.max = String(maxP);
                if (Number(splitPrefixInput.value) < info.prefix || Number(splitPrefixInput.value) > maxP) {
                    splitPrefixInput.value = String(suggested);
                }
            }

            updateMembershipCheck();
            runEqualSplit();
            if (info.version === 4) {
                runVlsmAllocation();
            } else if (vlsmErrorEl && vlsmTableWrap) {
                vlsmErrorEl.hidden = false;
                vlsmErrorEl.textContent = "VLSM host-count allocator applies to IPv4 supernets.";
                vlsmTableWrap.replaceChildren();
            }
        } catch (err) {
            currentBlock = null;
            statusBanner.classList.add("is-error");
            statusBanner.textContent = err.message;
            metricsGrid.replaceChildren();
            if (binAddressEl) binAddressEl.textContent = "";
            if (binMaskEl) binMaskEl.textContent = "";
        }
    }

    cidrInput.addEventListener("input", evaluateCidr);
    checkIpInput?.addEventListener("input", updateMembershipCheck);
    runSplitBtn?.addEventListener("click", runEqualSplit);
    runVlsmBtn?.addEventListener("click", runVlsmAllocation);

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            cidrInput.value = btn.dataset.cidr || "";
            if (cidrInput.value.includes(":")) {
                if (checkIpInput) checkIpInput.value = "2001:db8:85a3::1";
            } else if (checkIpInput) {
                const basePrefix = cidrInput.value.split(".")[0];
                checkIpInput.value =
                    basePrefix === "10"
                        ? "10.24.3.15"
                        : basePrefix === "172"
                            ? "172.16.5.11"
                            : "192.168.10.200";
            }
            evaluateCidr();
        });
    });

    evaluateCidr();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
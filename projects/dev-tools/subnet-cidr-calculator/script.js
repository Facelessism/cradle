import {
    calculateSubnet,
    splitIpv4Subnet,
    splitIpv6Subnet,
} from "./cidrMath.js";

const STORAGE_KEY = "cradle:subnet-cidr-calculator:state";

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function saveState(cidr, splitPrefix) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ cidr, splitPrefix }));
    } catch {
        // Ignore storage quota or private browsing errors
    }
}

function populateSplitOptions(selectEl, info, preferredPrefix) {
    const maxPrefix = info.version === 4 ? 32 : 128;
    const maxSelectable = Math.min(maxPrefix, info.prefix + 6);
    selectEl.replaceChildren();

    for (let p = info.prefix; p <= maxSelectable; p += 1) {
        const opt = document.createElement("option");
        const count = 1 << (p - info.prefix);
        opt.value = String(p);
        opt.textContent =
            p === info.prefix
                ? `/${p} (1 block — no split)`
                : `/${p} (${count} child subnets)`;
        selectEl.appendChild(opt);
    }

    const defaultTarget =
        preferredPrefix &&
            preferredPrefix >= info.prefix &&
            preferredPrefix <= maxSelectable
            ? preferredPrefix
            : Math.min(maxSelectable, info.prefix + 2);

    selectEl.value = String(defaultTarget);
}

function renderMetrics(listEl, info) {
    listEl.replaceChildren();

    const rows =
        info.version === 4
            ? [
                ["Normalized CIDR", info.cidr],
                ["Route Classification", info.routeType],
                ["Network Address", info.networkAddress],
                ["Broadcast Address", info.broadcastAddress],
                ["Subnet Mask", info.subnetMask],
                ["Wildcard Mask", info.wildcardMask],
                ["Usable Host Range", `${info.firstUsable} — ${info.lastUsable}`],
                ["Usable Hosts / Total", `${info.usableHosts} / ${info.totalAddresses}`],
            ]
            : [
                ["Normalized IPv6 CIDR", info.cidr],
                ["Expanded Network", info.expandedAddress],
                ["Classification", info.routeType],
                ["Prefix Length", `/${info.prefix} (${128 - info.prefix} host bits)`],
                ["First Address", info.firstUsable],
                ["Last Address", info.lastUsable],
                ["Total Addresses", info.totalAddresses],
            ];

    for (const [label, value] of rows) {
        const row = document.createElement("div");
        row.className = "metric-row";

        const dt = document.createElement("dt");
        dt.textContent = label;

        const dd = document.createElement("dd");
        dd.textContent = value;

        row.append(dt, dd);
        listEl.appendChild(row);
    }
}

function buildHighlightedIpv4Bits(binaryString, prefix) {
    const container = document.createElement("div");
    container.className = "binary-bits";

    let bitIndex = 0;
    for (const char of binaryString) {
        if (char === ".") {
            container.appendChild(document.createTextNode("."));
            continue;
        }
        const span = document.createElement("span");
        span.className = bitIndex < prefix ? "bit-net" : "bit-host";
        span.textContent = char;
        container.appendChild(span);
        bitIndex += 1;
    }

    return container;
}

function renderBinaryBreakdown(panelEl, info) {
    panelEl.replaceChildren();

    if (info.version === 4) {
        const entries = [
            ["Input IPv4 Binary", info.binary.address],
            ["Network Address Binary", info.binary.network],
            ["Subnet Mask Binary", info.binary.mask],
        ];

        for (const [title, bits] of entries) {
            const block = document.createElement("div");
            block.className = "binary-block";

            const label = document.createElement("div");
            label.className = "binary-label";
            label.textContent = title;

            block.append(label, buildHighlightedIpv4Bits(bits, info.prefix));
            panelEl.appendChild(block);
        }

        const legend = document.createElement("div");
        legend.className = "legend-row";
        legend.innerHTML = `<span class="bit-net">Network Bits (${info.prefix})</span><span class="bit-host">Host Bits (${32 - info.prefix})</span>`;
        panelEl.appendChild(legend);
    } else {
        const block = document.createElement("div");
        block.className = "binary-block";

        const label = document.createElement("div");
        label.className = "binary-label";
        label.textContent = "128-Bit BigInt Prefix Slicing Summary";

        const detail = document.createElement("div");
        detail.className = "binary-bits";
        detail.textContent = `Network Prefix: ${info.prefix} bits | Interface/Host Space: ${128 - info.prefix} bits`;

        block.append(label, detail);
        panelEl.appendChild(block);
    }
}

function renderSplitTree(treeEl, summaryEl, info, targetPrefix, onSelectSubnet) {
    treeEl.replaceChildren();

    const children =
        info.version === 4
            ? splitIpv4Subnet(info.cidr, targetPrefix)
            : splitIpv6Subnet(info.cidr, targetPrefix);

    summaryEl.textContent = `${children.length} subnet${children.length === 1 ? "" : "s"} at /${targetPrefix}`;

    const rootNode = document.createElement("div");
    rootNode.className = "tree-root";
    rootNode.textContent = `Root Block: ${info.cidr} (${info.usableHosts} usable)`;
    treeEl.appendChild(rootNode);

    const branchContainer = document.createElement("div");
    branchContainer.className = "tree-children";

    children.forEach((child, idx) => {
        const item = document.createElement("div");
        item.className = "tree-node";

        const cidrSpan = document.createElement("span");
        cidrSpan.className = "tree-node-cidr";
        cidrSpan.textContent = `#${idx + 1}  ${child.cidr}`;

        const rangeSpan = document.createElement("span");
        rangeSpan.className = "tree-node-range";
        rangeSpan.textContent = `${child.firstUsable} → ${child.lastUsable} (${child.usableHosts} hosts)`;

        const inspectBtn = document.createElement("button");
        inspectBtn.type = "button";
        inspectBtn.className = "tree-node-btn";
        inspectBtn.textContent = "Inspect";
        inspectBtn.addEventListener("click", () => onSelectSubnet(child.cidr));

        item.append(cidrSpan, rangeSpan, inspectBtn);
        branchContainer.appendChild(item);
    });

    treeEl.appendChild(branchContainer);
}

function init() {
    const inputEl = document.getElementById("cidr-input");
    const splitSelectEl = document.getElementById("split-prefix-select");
    const statusEl = document.getElementById("status-banner");
    const metricsEl = document.getElementById("metrics-list");
    const binaryEl = document.getElementById("binary-breakdown");
    const treeEl = document.getElementById("subnet-tree");
    const treeSummaryEl = document.getElementById("tree-summary");
    const chips = document.querySelectorAll(".chip[data-cidr]");

    if (!inputEl || !splitSelectEl || !statusEl || !metricsEl || !binaryEl || !treeEl) {
        return;
    }

    let lastBaseCidr = "";
    const saved = loadState();
    if (saved?.cidr) {
        inputEl.value = saved.cidr;
    }

    function update(preferredSplitPrefix) {
        try {
            const info = calculateSubnet(inputEl.value);
            statusEl.classList.remove("is-error");
            statusEl.textContent = `Valid IPv${info.version} CIDR block: ${info.cidr} — ${info.routeType}`;

            if (info.cidr !== lastBaseCidr) {
                populateSplitOptions(splitSelectEl, info, preferredSplitPrefix);
                lastBaseCidr = info.cidr;
            }

            const targetPrefix = Number(splitSelectEl.value) || info.prefix;
            renderMetrics(metricsEl, info);
            renderBinaryBreakdown(binaryEl, info);
            renderSplitTree(treeEl, treeSummaryEl, info, targetPrefix, (selectedCidr) => {
                inputEl.value = selectedCidr;
                lastBaseCidr = "";
                update();
            });

            saveState(inputEl.value.trim(), targetPrefix);
        } catch (err) {
            statusEl.classList.add("is-error");
            statusEl.textContent = err.message;
            metricsEl.replaceChildren();
            binaryEl.replaceChildren();
            treeEl.replaceChildren();
            if (treeSummaryEl) treeSummaryEl.textContent = "";
        }
    }

    inputEl.addEventListener("input", () => update());
    splitSelectEl.addEventListener("change", () => update(Number(splitSelectEl.value)));

    chips.forEach((chip) => {
        chip.addEventListener("click", () => {
            inputEl.value = chip.dataset.cidr || "";
            lastBaseCidr = "";
            update();
        });
    });

    update(saved?.splitPrefix);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
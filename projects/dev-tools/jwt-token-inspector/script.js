import {
    decodeJwt,
    signJwtHmac,
    verifyJwtSignature,
} from "./jwtDecoder.js";

const DEFAULT_SECRET = "cradle-local-secret";

function renderSegments(container, segments) {
    container.replaceChildren();
    const h = document.createElement("span");
    h.className = "seg-h";
    h.textContent = segments.header;

    const p = document.createElement("span");
    p.className = "seg-p";
    p.textContent = segments.payload;

    const s = document.createElement("span");
    s.className = "seg-s";
    s.textContent = segments.signature || "(unsigned)";

    container.append(
        h,
        document.createTextNode("."),
        p,
        document.createTextNode("."),
        s
    );
}

function renderClaims(container, entries) {
    container.replaceChildren();

    if (entries.length === 0) {
        const empty = document.createElement("p");
        empty.className = "helper-text";
        empty.textContent = "No claims present in token payload.";
        container.appendChild(empty);
        return;
    }

    for (const item of entries) {
        const row = document.createElement("div");
        row.className = "claim-item";

        const top = document.createElement("div");
        top.className = "claim-top";

        const keyEl = document.createElement("span");
        keyEl.className = "claim-key";
        keyEl.textContent = item.key;

        const labelEl = document.createElement("span");
        labelEl.className = "claim-label";
        labelEl.textContent = item.label || "Custom Claim";

        top.append(keyEl, labelEl);

        const valEl = document.createElement("div");
        valEl.className = "claim-val";
        valEl.textContent =
            typeof item.value === "object"
                ? JSON.stringify(item.value)
                : String(item.value);

        row.append(top, valEl);

        if (item.timestamp) {
            const timeEl = document.createElement("div");
            timeEl.className = "claim-time";
            timeEl.textContent = `${item.timestamp.iso} (${item.timestamp.relative})`;
            row.appendChild(timeEl);
        }

        container.appendChild(row);
    }
}

function setBanner(el, stateClass, text) {
    el.classList.remove("is-ok", "is-warn", "is-error");
    if (stateClass) {
        el.classList.add(stateClass);
    }
    el.textContent = text;
}

async function init() {
    const inputEl = document.getElementById("jwt-input");
    const secretEl = document.getElementById("secret-input");
    const segmentEl = document.getElementById("segment-preview");
    const decodeStatusEl = document.getElementById("decode-status");
    const verifyStatusEl = document.getElementById("verify-status");
    const headerOutputEl = document.getElementById("header-output");
    const payloadOutputEl = document.getElementById("payload-output");
    const claimsTableEl = document.getElementById("claims-table");
    const algBadgeEl = document.getElementById("alg-badge");
    const validityBadgeEl = document.getElementById("validity-badge");
    const validSampleBtn = document.getElementById("sample-valid-btn");
    const expiredSampleBtn = document.getElementById("sample-expired-btn");
    const clearBtn = document.getElementById("clear-btn");

    if (!inputEl || !decodeStatusEl || !headerOutputEl || !payloadOutputEl) {
        return;
    }

    let renderRunId = 0;

    async function buildSampleToken(expired) {
        const now = Math.floor(Date.now() / 1000);
        return signJwtHmac(
            { alg: "HS256", typ: "JWT" },
            {
                sub: "usr_8369",
                name: "Aditya Mahajan — देवनागरी 🚀",
                role: "maintainer",
                iat: expired ? now - 7200 : now,
                exp: expired ? now - 600 : now + 3600,
            },
            secretEl?.value || DEFAULT_SECRET
        );
    }

    async function inspect() {
        renderRunId += 1;
        const currentRun = renderRunId;
        const rawValue = inputEl.value;

        if (!rawValue.trim()) {
            segmentEl.replaceChildren();
            headerOutputEl.textContent = "{}";
            payloadOutputEl.textContent = "{}";
            claimsTableEl.replaceChildren();
            algBadgeEl.textContent = "—";
            validityBadgeEl.textContent = "—";
            setBanner(decodeStatusEl, "", "Paste a JWT above to decode header and payload.");
            setBanner(verifyStatusEl, "", "Awaiting token input.");
            return;
        }

        let decoded;
        try {
            decoded = decodeJwt(rawValue);
        } catch (err) {
            segmentEl.replaceChildren();
            headerOutputEl.textContent = "{}";
            payloadOutputEl.textContent = "{}";
            claimsTableEl.replaceChildren();
            algBadgeEl.textContent = "INVALID";
            validityBadgeEl.textContent = "ERROR";
            setBanner(decodeStatusEl, "is-error", err.message);
            setBanner(verifyStatusEl, "is-error", "Cannot verify signature of malformed token.");
            return;
        }

        renderSegments(segmentEl, decoded.segments);
        headerOutputEl.textContent = JSON.stringify(decoded.header, null, 2);
        payloadOutputEl.textContent = JSON.stringify(decoded.payload, null, 2);
        algBadgeEl.textContent = String(decoded.header.alg || "none");

        if (decoded.claims.isExpired) {
            validityBadgeEl.textContent = "EXPIRED";
            setBanner(
                decodeStatusEl,
                "is-warn",
                "Token decoded successfully, but the expiration (exp) timestamp is in the past."
            );
        } else if (decoded.claims.isNotYetValid) {
            validityBadgeEl.textContent = "NOT YET VALID";
            setBanner(
                decodeStatusEl,
                "is-warn",
                "Token decoded successfully, but the not-before (nbf) timestamp is in the future."
            );
        } else {
            validityBadgeEl.textContent = "ACTIVE";
            setBanner(decodeStatusEl, "is-ok", "Valid JWT structure and UTF-8 JSON payload.");
        }

        renderClaims(claimsTableEl, decoded.claims.entries);

        try {
            const verification = await verifyJwtSignature(
                decoded,
                secretEl ? secretEl.value : ""
            );
            if (currentRun !== renderRunId) return;

            setBanner(
                verifyStatusEl,
                verification.verified ? "is-ok" : "is-warn",
                verification.reason
            );
        } catch (err) {
            if (currentRun !== renderRunId) return;
            setBanner(verifyStatusEl, "is-error", err.message);
        }
    }

    inputEl.addEventListener("input", inspect);
    secretEl?.addEventListener("input", inspect);

    validSampleBtn?.addEventListener("click", async () => {
        inputEl.value = await buildSampleToken(false);
        inspect();
    });

    expiredSampleBtn?.addEventListener("click", async () => {
        inputEl.value = await buildSampleToken(true);
        inspect();
    });

    clearBtn?.addEventListener("click", () => {
        inputEl.value = "";
        inspect();
    });

    inputEl.value = await buildSampleToken(false);
    await inspect();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
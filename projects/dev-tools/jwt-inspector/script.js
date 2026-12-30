import {
    PRESET_TOKENS,
    parseJwtToken,
} from "./jwtParser.js";

function init() {
    const jwtInput = document.getElementById("jwt-input");
    const statusBadge = document.getElementById("status-badge");
    const statusBanner = document.getElementById("status-banner");
    const headerOutput = document.getElementById("header-output");
    const payloadOutput = document.getElementById("payload-output");
    const sigOutput = document.getElementById("sig-output");
    const timestampsList = document.getElementById("timestamps-list");
    const findingsList = document.getElementById("findings-list");
    const copyHeaderBtn = document.getElementById("copy-header-btn");
    const copyPayloadBtn = document.getElementById("copy-payload-btn");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");

    if (!jwtInput || !headerOutput || !payloadOutput || !findingsList) return;

    function render() {
        try {
            const parsed = parseJwtToken(jwtInput.value);
            headerOutput.textContent = JSON.stringify(parsed.header, null, 2);
            payloadOutput.textContent = JSON.stringify(parsed.payload, null, 2);
            if (sigOutput) {
                sigOutput.textContent = parsed.signaturePresent
                    ? parsed.segments.signature
                    : "(empty signature segment)";
            }

            if (statusBadge) {
                statusBadge.className = "badge";
                if (parsed.expired || parsed.findings.some((f) => f.severity === "high")) {
                    statusBadge.classList.add("is-error");
                    statusBadge.textContent = parsed.expired ? "Expired" : "Risk Flagged";
                } else {
                    statusBadge.classList.add("is-ok");
                    statusBadge.textContent = `alg: ${parsed.header.alg || "?"}`;
                }
            }

            if (statusBanner) {
                statusBanner.classList.remove("is-error");
                statusBanner.textContent =
                    "Decoded locally without network requests. Signature verification requires the issuer's secret or public key.";
            }

            if (timestampsList) {
                timestampsList.replaceChildren();
                if (parsed.timestamps.length === 0) {
                    const empty = document.createElement("div");
                    empty.className = "ts-row";
                    empty.textContent = "No standard timestamp claims (iat, nbf, exp) present.";
                    timestampsList.appendChild(empty);
                } else {
                    for (const ts of parsed.timestamps) {
                        const row = document.createElement("div");
                        row.className = "ts-row";
                        const left = document.createElement("span");
                        const keyEl = document.createElement("strong");
                        keyEl.textContent = `${ts.claim} (${ts.label})`;
                        left.appendChild(keyEl);

                        const right = document.createElement("span");
                        right.textContent = `${ts.iso} (${ts.relative})`;
                        row.append(left, right);
                        timestampsList.appendChild(row);
                    }
                }
            }

            findingsList.replaceChildren();
            if (parsed.findings.length === 0) {
                const ok = document.createElement("div");
                ok.className = "finding-item sev-ok";
                ok.textContent = "No structural or claim warnings detected.";
                findingsList.appendChild(ok);
            } else {
                for (const f of parsed.findings) {
                    const item = document.createElement("div");
                    item.className = `finding-item sev-${f.severity}`;
                    item.textContent = `[${f.severity.toUpperCase()}] ${f.message}`;
                    findingsList.appendChild(item);
                }
            }
        } catch (err) {
            if (statusBadge) {
                statusBadge.className = "badge is-error";
                statusBadge.textContent = "Invalid JWT";
            }
            if (statusBanner) {
                statusBanner.classList.add("is-error");
                statusBanner.textContent = err.message;
            }
            headerOutput.textContent = "{}";
            payloadOutput.textContent = "{}";
            if (sigOutput) sigOutput.textContent = "—";
            if (timestampsList) timestampsList.replaceChildren();
            findingsList.replaceChildren();
        }
    }

    async function copyText(text, btn, label) {
        try {
            await navigator.clipboard.writeText(text);
            btn.textContent = "Copied!";
            setTimeout(() => {
                btn.textContent = label;
            }, 1200);
        } catch {
            btn.textContent = "Select & Copy";
        }
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const preset = PRESET_TOKENS[btn.dataset.preset];
            if (!preset) return;
            jwtInput.value = preset.token;
            render();
        });
    });

    jwtInput.addEventListener("input", render);
    copyHeaderBtn?.addEventListener("click", () => {
        copyText(headerOutput.textContent || "", copyHeaderBtn, "Copy JSON");
    });
    copyPayloadBtn?.addEventListener("click", () => {
        copyText(payloadOutput.textContent || "", copyPayloadBtn, "Copy JSON");
    });

    jwtInput.value = PRESET_TOKENS.valid.token;
    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
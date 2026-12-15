import { simulateCorsExchange } from "./corsEvaluator.js";

const SCENARIOS = Object.freeze({
    "simple-ok": {
        clientOrigin: "https://app.example.com",
        targetUrl: "https://api.example.com/v1/public-feed",
        method: "GET",
        credentials: "same-origin",
        requestHeaders: "Accept: application/json",
        preflightStatus: "204",
        preflightHeaders: "",
        actualHeaders: "Access-Control-Allow-Origin: *\nContent-Type: application/json",
    },
    "preflight-json": {
        clientOrigin: "https://app.example.com",
        targetUrl: "https://api.example.com/v1/users",
        method: "POST",
        credentials: "same-origin",
        requestHeaders: "Content-Type: application/json\nAuthorization: Bearer token_123",
        preflightStatus: "204",
        preflightHeaders:
            "Access-Control-Allow-Origin: https://app.example.com\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\nAccess-Control-Allow-Headers: Content-Type, Authorization",
        actualHeaders:
            "Access-Control-Allow-Origin: https://app.example.com\nAccess-Control-Expose-Headers: X-Request-Id\nContent-Type: application/json\nX-Request-Id: req_98765\nX-RateLimit-Remaining: 42",
    },
    "wildcard-cred-conflict": {
        clientOrigin: "https://app.example.com",
        targetUrl: "https://api.example.com/v1/me",
        method: "GET",
        credentials: "include",
        requestHeaders: "Accept: application/json",
        preflightStatus: "204",
        preflightHeaders: "",
        actualHeaders:
            "Access-Control-Allow-Origin: *\nAccess-Control-Allow-Credentials: true\nContent-Type: application/json",
    },
    "missing-expose": {
        clientOrigin: "https://app.example.com",
        targetUrl: "https://api.example.com/v1/items",
        method: "GET",
        credentials: "same-origin",
        requestHeaders: "Accept: application/json",
        preflightStatus: "204",
        preflightHeaders: "",
        actualHeaders:
            "Access-Control-Allow-Origin: https://app.example.com\nContent-Type: application/json\nX-Total-Count: 250\nX-Trace-Id: abc-999",
    },
});

function renderTrace(container, result) {
    container.replaceChildren();

    const introCard = document.createElement("div");
    introCard.className = "trace-item is-pass";
    const introTitle = document.createElement("div");
    introTitle.className = "trace-title";
    introTitle.textContent = `Request Classification: ${result.requestKind}`;
    const introDetail = document.createElement("div");
    introDetail.className = "trace-detail";
    introDetail.textContent =
        result.classification.preflightReasons.length > 0
            ? result.classification.preflightReasons.join(" ")
            : "Uses CORS-safelisted method and safelisted headers; preflight OPTIONS skipped.";
    introCard.append(introTitle, introDetail);
    container.appendChild(introCard);

    if (result.preflight) {
        for (const check of result.preflight.checks) {
            const card = document.createElement("div");
            card.className = `trace-item ${check.passed ? "is-pass" : "is-fail"}`;
            const title = document.createElement("div");
            title.className = "trace-title";
            title.textContent = `${check.passed ? "PASS" : "FAIL"} — ${check.label}`;
            const detail = document.createElement("div");
            detail.className = "trace-detail";
            detail.textContent = check.detail;
            card.append(title, detail);
            container.appendChild(card);
        }
    }

    if (result.actual) {
        for (const check of result.actual.checks) {
            const card = document.createElement("div");
            card.className = `trace-item ${check.passed ? "is-pass" : "is-fail"}`;
            const title = document.createElement("div");
            title.className = "trace-title";
            title.textContent = `${check.passed ? "PASS" : "FAIL"} — ${check.label}`;
            const detail = document.createElement("div");
            detail.className = "trace-detail";
            detail.textContent = check.detail;
            card.append(title, detail);
            container.appendChild(card);
        }
    }
}

function init() {
    const clientOriginEl = document.getElementById("client-origin");
    const targetUrlEl = document.getElementById("target-url");
    const methodEl = document.getElementById("http-method");
    const credentialsEl = document.getElementById("credentials-mode");
    const requestHeadersEl = document.getElementById("request-headers");
    const preflightStatusEl = document.getElementById("preflight-status");
    const preflightHeadersEl = document.getElementById("preflight-headers");
    const actualHeadersEl = document.getElementById("actual-headers");
    const verdictBannerEl = document.getElementById("verdict-banner");
    const traceOutputEl = document.getElementById("trace-output");
    const exposureSummaryEl = document.getElementById("exposure-summary");
    const recommendedHeadersEl = document.getElementById("recommended-headers");
    const copyFixBtn = document.getElementById("copy-fix-btn");
    const scenarioBtns = document.querySelectorAll(".chip[data-scenario]");

    if (!clientOriginEl || !targetUrlEl || !verdictBannerEl || !traceOutputEl) return;

    function evaluate() {
        try {
            const result = simulateCorsExchange({
                clientOrigin: clientOriginEl.value,
                targetUrl: targetUrlEl.value,
                method: methodEl.value,
                credentials: credentialsEl.value,
                requestHeaders: requestHeadersEl.value,
                preflightStatus: preflightStatusEl.value,
                preflightResponseHeaders: preflightHeadersEl.value,
                responseHeaders: actualHeadersEl.value,
            });

            verdictBannerEl.classList.remove("is-ok", "is-error");
            if (result.allowed) {
                verdictBannerEl.classList.add("is-ok");
                verdictBannerEl.textContent = `ALLOWED — Browser permits JS access to response (${result.requestKind}).`;
            } else {
                verdictBannerEl.classList.add("is-error");
                verdictBannerEl.textContent = `BLOCKED BY CORS (${result.blockedStage?.toUpperCase()}) — NetworkError thrown to Fetch caller.`;
            }

            renderTrace(traceOutputEl, result);

            exposureSummaryEl.replaceChildren();
            const exposedLine = document.createElement("div");
            exposedLine.textContent = `JS-Readable Headers (response.headers): ${result.exposedHeaders.length > 0 ? result.exposedHeaders.join(", ") : "None"
                }`;
            const hiddenLine = document.createElement("div");
            hiddenLine.textContent = `Filtered/Hidden Headers: ${result.hiddenHeaders.length > 0 ? result.hiddenHeaders.join(", ") : "None"
                }`;
            exposureSummaryEl.append(exposedLine, hiddenLine);

            const formattedRec = Object.entries(result.recommendedServerHeaders)
                .map(([k, v]) => `${k}: ${v}`)
                .join("\n");
            recommendedHeadersEl.textContent =
                formattedRec || "# Same-origin request: no CORS headers required.";
        } catch (err) {
            verdictBannerEl.classList.remove("is-ok");
            verdictBannerEl.classList.add("is-error");
            verdictBannerEl.textContent = err.message;
            traceOutputEl.replaceChildren();
            exposureSummaryEl.replaceChildren();
            recommendedHeadersEl.textContent = "";
        }
    }

    [
        clientOriginEl,
        targetUrlEl,
        methodEl,
        credentialsEl,
        requestHeadersEl,
        preflightStatusEl,
        preflightHeadersEl,
        actualHeadersEl,
    ].forEach((el) => {
        el?.addEventListener("input", evaluate);
        el?.addEventListener("change", evaluate);
    });

    scenarioBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const scenario = SCENARIOS[btn.dataset.scenario];
            if (!scenario) return;
            clientOriginEl.value = scenario.clientOrigin;
            targetUrlEl.value = scenario.targetUrl;
            methodEl.value = scenario.method;
            credentialsEl.value = scenario.credentials;
            requestHeadersEl.value = scenario.requestHeaders;
            preflightStatusEl.value = scenario.preflightStatus;
            preflightHeadersEl.value = scenario.preflightHeaders;
            actualHeadersEl.value = scenario.actualHeaders;
            evaluate();
        });
    });

    copyFixBtn?.addEventListener("click", async () => {
        if (recommendedHeadersEl.textContent && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(recommendedHeadersEl.textContent);
            const orig = copyFixBtn.textContent;
            copyFixBtn.textContent = "Copied!";
            setTimeout(() => {
                copyFixBtn.textContent = orig;
            }, 1200);
        }
    });

    evaluate();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
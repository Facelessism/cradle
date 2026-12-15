export const CORS_SAFELISTED_METHODS = new Set(["GET", "HEAD", "POST"]);

export const CORS_SAFELISTED_REQUEST_HEADERS = new Set([
    "accept",
    "accept-language",
    "content-language",
    "content-type",
    "range",
]);

export const CORS_SAFELISTED_CONTENT_TYPES = new Set([
    "application/x-www-form-urlencoded",
    "multipart/form-data",
    "text/plain",
]);

export const CORS_SAFELISTED_RESPONSE_HEADERS = new Set([
    "cache-control",
    "content-language",
    "content-length",
    "content-type",
    "expires",
    "last-modified",
    "pragma",
]);

export const FORBIDDEN_REQUEST_HEADERS = new Set([
    "accept-charset",
    "accept-encoding",
    "access-control-request-headers",
    "access-control-request-method",
    "connection",
    "content-length",
    "cookie",
    "cookie2",
    "date",
    "dnt",
    "expect",
    "host",
    "keep-alive",
    "origin",
    "referer",
    "set-cookie",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
    "via",
]);

const UNSAFE_HEADER_VALUE_CHARS = /[\x00-\x08\x0a-\x1f\x7f"():<>?@[\\\]{}]/;

export function parseHeaderLines(rawHeaders) {
    if (!rawHeaders) return {};
    if (typeof rawHeaders === "object" && !Array.isArray(rawHeaders)) {
        const normalized = {};
        for (const [k, v] of Object.entries(rawHeaders)) {
            if (k && k.trim()) {
                normalized[k.trim().toLowerCase()] = String(v ?? "").trim();
            }
        }
        return normalized;
    }

    const result = {};
    const lines = String(rawHeaders).split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const colonIdx = trimmed.indexOf(":");
        if (colonIdx <= 0) {
            throw new Error(`Malformed header line "${trimmed}": expected "Name: Value".`);
        }
        const name = trimmed.slice(0, colonIdx).trim().toLowerCase();
        const value = trimmed.slice(colonIdx + 1).trim();
        if (Object.prototype.hasOwnProperty.call(result, name)) {
            result[name] = `${result[name]}, ${value}`;
        } else {
            result[name] = value;
        }
    }
    return result;
}

function parseCsvList(value) {
    if (!value || typeof value !== "string") return [];
    return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
}

export function normalizeOrigin(urlOrOrigin) {
    if (!urlOrOrigin || typeof urlOrOrigin !== "string") {
        throw new Error("Origin or URL must be a non-empty string.");
    }
    const trimmed = urlOrOrigin.trim();
    if (trimmed === "null") return "null";

    let parsed;
    try {
        parsed = new URL(trimmed);
    } catch {
        throw new Error(`Invalid URL or Origin "${urlOrOrigin}".`);
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error(`Unsupported scheme "${parsed.protocol}": expected http: or https:.`);
    }

    return parsed.origin;
}

export function isSafelistedContentType(contentTypeValue) {
    if (!contentTypeValue || typeof contentTypeValue !== "string") return false;
    const mimeEssence = contentTypeValue.split(";")[0].trim().toLowerCase();
    return CORS_SAFELISTED_CONTENT_TYPES.has(mimeEssence);
}

export function classifyCorsRequest(requestOptions) {
    const method = String(requestOptions.method || "GET")
        .trim()
        .toUpperCase();
    if (!/^[A-Z-]+$/.test(method)) {
        throw new Error(`Invalid HTTP method "${method}".`);
    }

    const headers = parseHeaderLines(requestOptions.headers);
    const forbiddenHeadersUsed = [];
    const nonSafelistedHeaders = [];

    for (const [name, value] of Object.entries(headers)) {
        if (
            FORBIDDEN_REQUEST_HEADERS.has(name) ||
            name.startsWith("proxy-") ||
            name.startsWith("sec-")
        ) {
            forbiddenHeadersUsed.push(name);
            continue;
        }

        if (!CORS_SAFELISTED_REQUEST_HEADERS.has(name)) {
            nonSafelistedHeaders.push(name);
            continue;
        }

        if (UNSAFE_HEADER_VALUE_CHARS.test(value) || value.length > 128) {
            nonSafelistedHeaders.push(name);
            continue;
        }

        if (name === "content-type" && !isSafelistedContentType(value)) {
            nonSafelistedHeaders.push(name);
        }

        if (name === "range" && !/^bytes=\d*-\d*$/i.test(value)) {
            nonSafelistedHeaders.push(name);
        }
    }

    const reasons = [];
    if (!CORS_SAFELISTED_METHODS.has(method)) {
        reasons.push(`HTTP method "${method}" is not CORS-safelisted (only GET, HEAD, POST).`);
    }
    if (nonSafelistedHeaders.length > 0) {
        reasons.push(
            `Non-safelisted request header(s): ${nonSafelistedHeaders.sort().join(", ")}.`
        );
    }
    if (requestOptions.hasUploadProgressListeners) {
        reasons.push("XMLHttpRequest upload progress listeners force a CORS preflight.");
    }
    if (requestOptions.usedReadableStreamBody) {
        reasons.push("ReadableStream request bodies force a CORS preflight.");
    }

    const requiresPreflight = reasons.length > 0;

    return {
        method,
        headers,
        requiresPreflight,
        requestKind: requiresPreflight ? "Preflighted Request" : "Simple Request",
        preflightReasons: reasons,
        nonSafelistedHeaders: nonSafelistedHeaders.sort(),
        forbiddenHeadersUsed: forbiddenHeadersUsed.sort(),
    };
}

function evaluateOriginMatch(allowOriginHeader, requestOrigin, credentialsMode) {
    if (!allowOriginHeader) {
        return {
            allowed: false,
            reason: "Missing Access-Control-Allow-Origin response header.",
        };
    }

    const trimmed = allowOriginHeader.trim();
    if (trimmed.includes(",")) {
        return {
            allowed: false,
            reason:
                "Access-Control-Allow-Origin cannot contain multiple comma-separated origins.",
        };
    }

    if (trimmed === "*") {
        if (credentialsMode === "include") {
            return {
                allowed: false,
                reason:
                    'Credentialed request ("credentials: include") cannot use wildcard Access-Control-Allow-Origin: *.',
            };
        }
        return {
            allowed: true,
            reason: "Wildcard Access-Control-Allow-Origin: * matches anonymous cross-origin request.",
        };
    }

    if (trimmed === requestOrigin) {
        return {
            allowed: true,
            reason: `Access-Control-Allow-Origin exactly matches "${requestOrigin}".`,
        };
    }

    return {
        allowed: false,
        reason: `Origin mismatch: server returned "${trimmed}", but browser sent Origin "${requestOrigin}".`,
    };
}

function evaluateCredentialsHeader(allowCredentialsHeader, credentialsMode) {
    if (credentialsMode !== "include") {
        return { allowed: true, reason: "Credentials mode is not 'include'." };
    }

    if (allowCredentialsHeader?.trim() === "true") {
        return {
            allowed: true,
            reason: "Server explicitly opted in with Access-Control-Allow-Credentials: true.",
        };
    }

    return {
        allowed: false,
        reason:
            'Credentialed request requires Access-Control-Allow-Credentials: true (case-sensitive).',
    };
}

export function simulateCorsExchange(config) {
    const clientOrigin = normalizeOrigin(config.clientOrigin || "https://app.example.com");
    const targetOrigin = normalizeOrigin(config.targetUrl || "https://api.example.com/v1/data");
    const credentialsMode = config.credentials || "same-origin";

    const classification = classifyCorsRequest({
        method: config.method || "GET",
        headers: config.requestHeaders || "",
        hasUploadProgressListeners: Boolean(config.hasUploadProgressListeners),
        usedReadableStreamBody: Boolean(config.usedReadableStreamBody),
    });

    if (clientOrigin === targetOrigin) {
        const rawRespHeaders = parseHeaderLines(config.responseHeaders || "");
        return {
            sameOrigin: true,
            allowed: true,
            requestKind: "Same-Origin Request (CORS Bypassed)",
            classification,
            preflight: null,
            actual: {
                allowed: true,
                checks: [
                    {
                        passed: true,
                        label: "Same-Origin Policy",
                        detail: `Client and target share exact origin ${clientOrigin}.`,
                    },
                ],
            },
            exposedHeaders: Object.keys(rawRespHeaders).sort(),
            hiddenHeaders: [],
            recommendedServerHeaders: {},
        };
    }

    const preflightResp = parseHeaderLines(config.preflightResponseHeaders || "");
    const actualResp = parseHeaderLines(config.responseHeaders || "");
    const preflightStatus = Number(config.preflightStatus ?? 204);

    let preflightResult = null;
    if (classification.requiresPreflight) {
        const checks = [];
        const statusOk = preflightStatus >= 200 && preflightStatus <= 299;
        checks.push({
            passed: statusOk,
            label: "Preflight HTTP Status",
            detail: statusOk
                ? `OPTIONS returned ${preflightStatus} (2xx OK).`
                : `OPTIONS returned ${preflightStatus}: preflight must return an HTTP 2xx status.`,
        });

        const originCheck = evaluateOriginMatch(
            preflightResp["access-control-allow-origin"],
            clientOrigin,
            credentialsMode
        );
        checks.push({
            passed: originCheck.allowed,
            label: "Preflight Origin Check",
            detail: originCheck.reason,
        });

        const credCheck = evaluateCredentialsHeader(
            preflightResp["access-control-allow-credentials"],
            credentialsMode
        );
        checks.push({
            passed: credCheck.allowed,
            label: "Preflight Credentials Check",
            detail: credCheck.reason,
        });

        const allowedMethodsRaw = parseCsvList(
            preflightResp["access-control-allow-methods"]
        ).map((m) => m.toUpperCase());
        const methodWildcardAllowed =
            allowedMethodsRaw.includes("*") && credentialsMode !== "include";
        const methodAllowed =
            CORS_SAFELISTED_METHODS.has(classification.method) ||
            allowedMethodsRaw.includes(classification.method) ||
            methodWildcardAllowed;

        checks.push({
            passed: methodAllowed,
            label: "Preflight Method Check",
            detail: methodAllowed
                ? `Method "${classification.method}" permitted by Access-Control-Allow-Methods.`
                : `Method "${classification.method}" is not listed in Access-Control-Allow-Methods.`,
        });

        const allowedHeadersLower = new Set(
            parseCsvList(preflightResp["access-control-allow-headers"]).map((h) =>
                h.toLowerCase()
            )
        );
        const headerWildcardAllowed =
            allowedHeadersLower.has("*") && credentialsMode !== "include";

        const missingHeaders = classification.nonSafelistedHeaders.filter(
            (h) => !allowedHeadersLower.has(h) && !headerWildcardAllowed
        );

        const headersAllowed = missingHeaders.length === 0;
        checks.push({
            passed: headersAllowed,
            label: "Preflight Headers Check",
            detail: headersAllowed
                ? classification.nonSafelistedHeaders.length === 0
                    ? "No non-safelisted headers requested."
                    : `All requested headers (${classification.nonSafelistedHeaders.join(", ")}) permitted.`
                : `Missing from Access-Control-Allow-Headers: ${missingHeaders.join(", ")}.`,
        });

        const allPassed = checks.every((c) => c.passed);
        preflightResult = {
            executed: true,
            allowed: allPassed,
            status: preflightStatus,
            checks,
        };

        if (!allPassed) {
            return {
                sameOrigin: false,
                allowed: false,
                blockedStage: "preflight",
                requestKind: classification.requestKind,
                classification,
                preflight: preflightResult,
                actual: null,
                exposedHeaders: [],
                hiddenHeaders: Object.keys(actualResp).sort(),
                recommendedServerHeaders: buildRecommendedHeaders(
                    clientOrigin,
                    credentialsMode,
                    classification,
                    Object.keys(actualResp)
                ),
            };
        }
    }

    const actualChecks = [];
    const actualOriginCheck = evaluateOriginMatch(
        actualResp["access-control-allow-origin"],
        clientOrigin,
        credentialsMode
    );
    actualChecks.push({
        passed: actualOriginCheck.allowed,
        label: "Response Origin Check",
        detail: actualOriginCheck.reason,
    });

    const actualCredCheck = evaluateCredentialsHeader(
        actualResp["access-control-allow-credentials"],
        credentialsMode
    );
    actualChecks.push({
        passed: actualCredCheck.allowed,
        label: "Response Credentials Check",
        detail: actualCredCheck.reason,
    });

    const actualAllowed = actualChecks.every((c) => c.passed);

    const exposeList = parseCsvList(
        actualResp["access-control-expose-headers"]
    ).map((h) => h.toLowerCase());
    const exposeWildcard =
        exposeList.includes("*") && credentialsMode !== "include";

    const exposedHeaders = [];
    const hiddenHeaders = [];

    for (const headerName of Object.keys(actualResp).sort()) {
        if (headerName.startsWith("access-control-")) continue;
        if (
            CORS_SAFELISTED_RESPONSE_HEADERS.has(headerName) ||
            exposeList.includes(headerName) ||
            exposeWildcard
        ) {
            exposedHeaders.push(headerName);
        } else {
            hiddenHeaders.push(headerName);
        }
    }

    return {
        sameOrigin: false,
        allowed: actualAllowed,
        blockedStage: actualAllowed ? null : "actual",
        requestKind: classification.requestKind,
        classification,
        preflight: preflightResult,
        actual: {
            allowed: actualAllowed,
            checks: actualChecks,
        },
        exposedHeaders: actualAllowed ? exposedHeaders : [],
        hiddenHeaders,
        recommendedServerHeaders: buildRecommendedHeaders(
            clientOrigin,
            credentialsMode,
            classification,
            hiddenHeaders
        ),
    };
}

export function buildRecommendedHeaders(
    clientOrigin,
    credentialsMode,
    classification,
    customResponseHeaders = []
) {
    const headers = {
        "Access-Control-Allow-Origin":
            credentialsMode === "include" ? clientOrigin : clientOrigin,
    };

    if (credentialsMode === "include") {
        headers["Access-Control-Allow-Credentials"] = "true";
        headers["Vary"] = "Origin";
    }

    if (classification.requiresPreflight) {
        const methods = new Set(["GET", "HEAD", "POST", classification.method]);
        headers["Access-Control-Allow-Methods"] = [...methods].join(", ");
        if (classification.nonSafelistedHeaders.length > 0) {
            headers["Access-Control-Allow-Headers"] =
                classification.nonSafelistedHeaders.join(", ");
        }
        headers["Access-Control-Max-Age"] = "86400";
    }

    const extraExpose = customResponseHeaders.filter(
        (h) =>
            !CORS_SAFELISTED_RESPONSE_HEADERS.has(h.toLowerCase()) &&
            !h.toLowerCase().startsWith("access-control-")
    );
    if (extraExpose.length > 0) {
        headers["Access-Control-Expose-Headers"] = extraExpose.join(", ");
    }

    return headers;
}
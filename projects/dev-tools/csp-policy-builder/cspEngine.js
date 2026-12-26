export const DIRECTIVE_CATALOG = Object.freeze([
    {
        name: "default-src",
        group: "Fetch",
        description: "Fallback fetch policy for resource types without an explicit directive.",
    },
    {
        name: "script-src",
        group: "Fetch",
        description: "Allowed sources for executable JavaScript.",
    },
    {
        name: "style-src",
        group: "Fetch",
        description: "Allowed sources for stylesheets and inline styles.",
    },
    {
        name: "img-src",
        group: "Fetch",
        description: "Allowed sources for images and favicons.",
    },
    {
        name: "font-src",
        group: "Fetch",
        description: "Allowed sources for web fonts loaded via @font-face.",
    },
    {
        name: "connect-src",
        group: "Fetch",
        description: "Allowed endpoints for fetch(), XHR, WebSocket, and EventSource.",
    },
    {
        name: "media-src",
        group: "Fetch",
        description: "Allowed sources for audio and video media elements.",
    },
    {
        name: "frame-src",
        group: "Fetch",
        description: "Allowed origins for nested browsing contexts (iframes).",
    },
    {
        name: "worker-src",
        group: "Fetch",
        description: "Allowed sources for Worker, SharedWorker, and ServiceWorker scripts.",
    },
    {
        name: "object-src",
        group: "Fetch",
        description: "Allowed sources for plugins (<object>, <embed>, <applet>).",
    },
    {
        name: "base-uri",
        group: "Document",
        description: "Restricts URLs permitted in the document <base> element.",
    },
    {
        name: "form-action",
        group: "Document",
        description: "Restricts target URLs permitted for <form> submissions.",
    },
    {
        name: "frame-ancestors",
        group: "Navigation",
        description: "Restricts which parent origins may embed this page (clickjacking defense).",
    },
    {
        name: "upgrade-insecure-requests",
        group: "Document",
        description: "Flag directive instructing browsers to upgrade HTTP subresources to HTTPS.",
        isValueless: true,
    },
]);

export const VALUELESS_DIRECTIVES = new Set([
    "upgrade-insecure-requests",
    "block-all-mixed-content",
    "sandbox",
]);

export const CSP_KEYWORDS = new Set([
    "'none'",
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "'strict-dynamic'",
    "'unsafe-hashes'",
    "'report-sample'",
    "'wasm-unsafe-eval'",
]);

export const PRESET_POLICIES = Object.freeze({
    strict: {
        name: "Strict Zero-Trust SPA",
        header:
            "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
    },
    nonceApi: {
        name: "Nonce + API Backend",
        header:
            "default-src 'self'; script-src 'self' 'nonce-rAnd0m123' 'strict-dynamic'; style-src 'self' 'sha256-abc123def456=='; img-src 'self' https: data:; connect-src 'self' https://api.example.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    },
    permissive: {
        name: "Risky Legacy Policy (Audit Demo)",
        header:
            "default-src * 'unsafe-inline' 'unsafe-eval' data:; script-src http://cdn.example.com 'unsafe-inline' 'unsafe-eval'; object-src *; img-src *",
    },
});

const NONCE_REGEX = /^'nonce-[A-Za-z0-9+/=_-]+'$/i;
const HASH_REGEX = /^'(sha256|sha384|sha512)-[A-Za-z0-9+/=_-]+'$/i;

export function normalizeSourceToken(rawToken) {
    const token = String(rawToken || "").trim();
    if (!token) return "";

    const lower = token.toLowerCase();
    if (CSP_KEYWORDS.has(lower)) {
        return lower;
    }
    if (
        lower === "none" ||
        lower === "self" ||
        lower === "unsafe-inline" ||
        lower === "unsafe-eval" ||
        lower === "strict-dynamic"
    ) {
        return `'${lower}'`;
    }
    if (NONCE_REGEX.test(token) || HASH_REGEX.test(token)) {
        const firstDash = token.indexOf("-");
        return `${token.slice(0, firstDash).toLowerCase()}${token.slice(firstDash)}`;
    }
    if (/^(https?|wss?|data|blob|filesystem|mediastream):$/i.test(token)) {
        return lower;
    }
    return token;
}

export function deduplicateSources(sources) {
    const seen = new Set();
    const result = [];
    for (const raw of sources) {
        const normalized = normalizeSourceToken(raw);
        if (!normalized) continue;
        const key = NONCE_REGEX.test(normalized) || HASH_REGEX.test(normalized)
            ? normalized
            : normalized.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            result.push(normalized);
        }
    }
    return result;
}

export function parseCspHeader(headerValue) {
    if (typeof headerValue !== "string") {
        throw new TypeError("CSP header value must be a string.");
    }

    const cleaned = headerValue
        .replace(/^Content-Security-Policy(?:-Report-Only)?\s*:\s*/i, "")
        .trim();

    if (!cleaned) {
        return {
            directives: [],
            duplicatesRemoved: 0,
        };
    }

    const directiveMap = new Map();
    const rawSegments = cleaned.split(";");
    let duplicatesRemoved = 0;

    for (const segment of rawSegments) {
        const trimmed = segment.trim();
        if (!trimmed) continue;

        const parts = trimmed.split(/\s+/).filter(Boolean);
        const name = parts[0].toLowerCase();
        if (!/^[a-z][a-z0-9-]*$/.test(name)) {
            throw new SyntaxError(`Invalid CSP directive name "${parts[0]}".`);
        }

        const rawValues = parts.slice(1);
        const existing = directiveMap.get(name) || [];
        const combined = [...existing, ...rawValues];
        const deduped = deduplicateSources(combined);
        duplicatesRemoved += combined.length - deduped.length;
        directiveMap.set(name, deduped);
    }

    const directives = [...directiveMap.entries()].map(([name, sources]) => ({
        name,
        sources,
    }));

    return {
        directives,
        duplicatesRemoved,
    };
}

export function serializeCspHeader(directives) {
    if (!Array.isArray(directives)) {
        throw new TypeError("Directives must be an array of { name, sources } objects.");
    }

    const segments = [];
    for (const entry of directives) {
        if (!entry || !entry.name) continue;
        const name = String(entry.name).trim().toLowerCase();
        if (!name) continue;

        const sources = deduplicateSources(entry.sources || []);
        if (VALUELESS_DIRECTIVES.has(name) && sources.length === 0) {
            segments.push(name);
        } else if (sources.length > 0) {
            segments.push(`${name} ${sources.join(" ")}`);
        }
    }

    return segments.join("; ");
}

export function buildCspMetaTag(headerString) {
    const escaped = String(headerString || "")
        .replace(/&/g, "&")
        .replace(/"/g, """);
  return `<meta http-equiv="Content-Security-Policy" content="${escaped}" />`;
}

export function formatNonceToken(rawNonce) {
    const clean = String(rawNonce || "").trim().replace(/^'|'$/g, "").replace(/^nonce-/i, "");
    if (!clean) {
        throw new Error("Nonce value cannot be empty.");
    }
    return `'nonce-${clean}'`;
}

export function auditCspPolicy(directives) {
    const findings = [];
    const dirMap = new Map();

    for (const entry of directives || []) {
        if (!entry || !entry.name) continue;
        dirMap.set(entry.name.toLowerCase(), deduplicateSources(entry.sources || []));
    }

    const addFinding = (severity, directive, code, message) => {
        findings.push({ severity, directive, code, message });
    };

    if (dirMap.size === 0) {
        addFinding("high", "*", "empty-policy", "CSP policy contains no directives.");
        return { score: 0, grade: "F", findings, counts: { high: 1, medium: 0, low: 0 } };
    }

    if (!dirMap.has("default-src")) {
        addFinding(
            "medium",
            "default-src",
            "missing-default-src",
            "Missing default-src fallback directive leaves unspecified fetch types unrestricted."
        );
    }

    if (!dirMap.has("object-src")) {
        addFinding(
            "medium",
            "object-src",
            "missing-object-src",
            "Missing object-src 'none' allows legacy plugin execution vectors."
        );
    }

    if (!dirMap.has("base-uri")) {
        addFinding(
            "low",
            "base-uri",
            "missing-base-uri",
            "Missing base-uri directive may allow <base> tag injection attacks."
        );
    }

    if (!dirMap.has("frame-ancestors")) {
        addFinding(
            "low",
            "frame-ancestors",
            "missing-frame-ancestors",
            "Missing frame-ancestors directive leaves the page vulnerable to clickjacking."
        );
    }

    for (const [name, sources] of dirMap.entries()) {
        const hasNone = sources.includes("'none'");
        if (hasNone && sources.length > 1) {
            addFinding(
                "medium",
                name,
                "none-with-other-sources",
                `Directive ${name} combines 'none' with other sources; browsers ignore 'none' when other values are present.`
            );
        }

        if (sources.includes("*")) {
            addFinding(
                "high",
                name,
                "wildcard-source",
                `Directive ${name} uses wildcard '*', allowing resources from any origin.`
            );
        }

        if (sources.includes("'unsafe-eval'")) {
            addFinding(
                "high",
                name,
                "unsafe-eval",
                `Directive ${name} permits 'unsafe-eval' (eval(), new Function()), weakening XSS protection.`
            );
        }

        if (sources.includes("'unsafe-inline'")) {
            const hasNonceOrHash = sources.some(
                (s) => NONCE_REGEX.test(s) || HASH_REGEX.test(s)
            );
            if (name === "script-src" || name === "default-src") {
                addFinding(
                    hasNonceOrHash ? "low" : "high",
                    name,
                    "unsafe-inline-script",
                    hasNonceOrHash
                        ? `Directive ${name} includes 'unsafe-inline' as a fallback alongside a nonce/hash (ignored by modern CSP2+ browsers).`
                        : `Directive ${name} permits 'unsafe-inline', allowing arbitrary inline script execution.`
                );
            } else if (name === "style-src") {
                addFinding(
                    "medium",
                    name,
                    "unsafe-inline-style",
                    "Directive style-src permits 'unsafe-inline', which weakens CSS injection defenses."
                );
            }
        }

        if ((name === "script-src" || name === "default-src") && sources.includes("data:")) {
            addFinding(
                "high",
                name,
                "data-uri-script",
                `Directive ${name} allows 'data:' URIs, enabling inline script payload bypasses.`
            );
        }

        for (const src of sources) {
            if (/^http:\/\//i.test(src)) {
                addFinding(
                    "medium",
                    name,
                    "insecure-http-origin",
                    `Directive ${name} allows unencrypted HTTP origin "${src}". Prefer HTTPS.`
                );
            }
        }
    }

    let penalty = 0;
    const counts = { high: 0, medium: 0, low: 0 };
    for (const f of findings) {
        if (f.severity === "high") {
            penalty += 25;
            counts.high += 1;
        } else if (f.severity === "medium") {
            penalty += 12;
            counts.medium += 1;
        } else {
            penalty += 4;
            counts.low += 1;
        }
    }

    const score = Math.max(0, Math.min(100, 100 - penalty));
    let grade = "A";
    if (score < 40) grade = "F";
    else if (score < 60) grade = "D";
    else if (score < 75) grade = "C";
    else if (score < 90) grade = "B";

    return {
        score,
        grade,
        findings,
        counts,
    };
}
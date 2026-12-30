export const MONTH_NAMES = Object.freeze([
    "",
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]);

export const MONTH_ALIASES = Object.freeze({
    JAN: 1,
    FEB: 2,
    MAR: 3,
    APR: 4,
    MAY: 5,
    JUN: 6,
    JUL: 7,
    AUG: 8,
    SEP: 9,
    OCT: 10,
    NOV: 11,
    DEC: 12,
});

export const DOW_NAMES = Object.freeze([
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
]);

export const DOW_ALIASES = Object.freeze({
    SUN: 0,
    MON: 1,
    TUE: 2,
    WED: 3,
    THU: 4,
    FRI: 5,
    SAT: 6,
});

export const CRON_ALIASES = Object.freeze({
    "@yearly": "0 0 1 1 *",
    "@annually": "0 0 1 1 *",
    "@monthly": "0 0 1 * *",
    "@weekly": "0 0 * * 0",
    "@daily": "0 0 * * *",
    "@midnight": "0 0 * * *",
    "@hourly": "0 * * * *",
});

export const PRESET_SCHEDULES = Object.freeze({
    every5: { label: "Every 5 min", expr: "*/5 * * * *" },
    hourly: { label: "Hourly", expr: "0 * * * *" },
    weekdays9: { label: "Weekdays 9 AM", expr: "0 9 * * 1-5" },
    midnight: { label: "Daily Midnight", expr: "0 0 * * *" },
    monthly: { label: "1st of Month", expr: "0 6 1 * *" },
    quarterly: { label: "Quarterly", expr: "0 0 1 1,4,7,10 *" },
});

const FIELD_SPECS = Object.freeze([
    { key: "minute", label: "Minute", min: 0, max: 59, aliases: null },
    { key: "hour", label: "Hour", min: 0, max: 23, aliases: null },
    { key: "dom", label: "Day of Month", min: 1, max: 31, aliases: null },
    { key: "month", label: "Month", min: 1, max: 12, aliases: MONTH_ALIASES },
    { key: "dow", label: "Day of Week", min: 0, max: 6, aliases: DOW_ALIASES, allowSevenAsZero: true },
]);

function parseValue(token, spec) {
    const upper = String(token || "").trim().toUpperCase();
    if (!upper) {
        throw new SyntaxError(`${spec.label}: empty value.`);
    }
    if (spec.aliases && Object.prototype.hasOwnProperty.call(spec.aliases, upper)) {
        return spec.aliases[upper];
    }
    if (!/^\d+$/.test(upper)) {
        throw new SyntaxError(`${spec.label}: invalid token "${token}".`);
    }
    let num = parseInt(upper, 10);
    if (spec.allowSevenAsZero && num === 7) {
        num = 0;
    }
    if (num < spec.min || num > spec.max) {
        throw new RangeError(
            `${spec.label}: value ${num} is out of range (${spec.min}-${spec.max}).`
        );
    }
    return num;
}

export function parseCronField(rawField, spec) {
    const field = String(rawField || "").trim();
    if (!field) {
        throw new SyntaxError(`${spec.label}: field is empty.`);
    }

    const values = new Set();
    const segments = field.split(",");

    for (const segment of segments) {
        const part = segment.trim();
        if (!part) {
            throw new SyntaxError(`${spec.label}: empty list item in "${field}".`);
        }

        const slashParts = part.split("/");
        if (slashParts.length > 2) {
            throw new SyntaxError(`${spec.label}: invalid step syntax "${part}".`);
        }

        const rangeExpr = slashParts[0];
        const stepStr = slashParts[1];
        let step = 1;

        if (stepStr !== undefined) {
            if (!/^\d+$/.test(stepStr)) {
                throw new SyntaxError(`${spec.label}: invalid step "${stepStr}".`);
            }
            step = parseInt(stepStr, 10);
            if (step < 1 || step > spec.max - spec.min + 1) {
                throw new RangeError(`${spec.label}: step ${step} is out of bounds.`);
            }
        }

        let start;
        let end;

        if (rangeExpr === "*") {
            start = spec.min;
            end = spec.max;
        } else if (rangeExpr.includes("-")) {
            const bounds = rangeExpr.split("-");
            if (bounds.length !== 2) {
                throw new SyntaxError(`${spec.label}: invalid range "${rangeExpr}".`);
            }
            start = parseValue(bounds[0], spec);
            end = parseValue(bounds[1], spec);
            if (start > end) {
                throw new RangeError(
                    `${spec.label}: range start (${start}) cannot exceed end (${end}).`
                );
            }
        } else {
            start = parseValue(rangeExpr, spec);
            end = stepStr !== undefined ? spec.max : start;
        }

        for (let v = start; v <= end; v += step) {
            values.add(spec.allowSevenAsZero && v === 7 ? 0 : v);
        }
    }

    const sorted = Array.from(values).sort((a, b) => a - b);
    return {
        key: spec.key,
        raw: field,
        isWildcard: field === "*",
        values: sorted,
        set: values,
    };
}

export function normalizeCronExpression(input) {
    const trimmed = String(input || "").trim();
    if (!trimmed) {
        throw new SyntaxError("Enter a 5-field cron expression or alias (e.g., @daily).");
    }
    const lower = trimmed.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(CRON_ALIASES, lower)) {
        return CRON_ALIASES[lower];
    }
    return trimmed.replace(/\s+/g, " ");
}

export function parseCronExpression(input) {
    const normalized = normalizeCronExpression(input);
    const parts = normalized.split(" ");
    if (parts.length !== 5) {
        throw new SyntaxError(
            `Expected 5 space-separated fields (min hour dom mon dow), got ${parts.length}.`
        );
    }

    const fields = FIELD_SPECS.map((spec, idx) => parseCronField(parts[idx], spec));
    const [minute, hour, dom, month, dow] = fields;

    return {
        expression: normalized,
        parts,
        minute,
        hour,
        dom,
        month,
        dow,
        description: describeCron(minute, hour, dom, month, dow),
    };
}

function pad2(n) {
    return String(n).padStart(2, "0");
}

function formatList(items, mapper = (v) => String(v)) {
    const mapped = items.map(mapper);
    if (mapped.length === 1) return mapped[0];
    if (mapped.length === 2) return `${mapped[0]} and ${mapped[1]}`;
    return `${mapped.slice(0, -1).join(", ")}, and ${mapped[mapped.length - 1]}`;
}

export function describeCron(minute, hour, dom, month, dow) {
    const clauses = [];

    if (minute.raw === "*" && hour.raw === "*") {
        clauses.push("Every minute");
    } else if (minute.raw.startsWith("*/") && hour.raw === "*") {
        clauses.push(`Every ${minute.raw.slice(2)} minutes`);
    } else if (minute.values.length === 1 && hour.raw === "*") {
        clauses.push(`At minute ${pad2(minute.values[0])} past every hour`);
    } else if (minute.values.length === 1 && hour.values.length === 1) {
        clauses.push(`At ${pad2(hour.values[0])}:${pad2(minute.values[0])}`);
    } else {
        const minText = minute.isWildcard
            ? "every minute"
            : `minute ${formatList(minute.values, pad2)}`;
        const hourText = hour.isWildcard
            ? "every hour"
            : `hour ${formatList(hour.values, pad2)}`;
        clauses.push(`At ${minText} of ${hourText}`);
    }

    if (!dom.isWildcard) {
        clauses.push(`on day ${formatList(dom.values)} of the month`);
    }

    if (!month.isWildcard) {
        clauses.push(`in ${formatList(month.values, (m) => MONTH_NAMES[m] || String(m))}`);
    }

    if (!dow.isWildcard) {
        if (dow.raw === "1-5") {
            clauses.push("on weekdays (Monday–Friday)");
        } else if (dow.raw === "0,6" || dow.raw === "6,0") {
            clauses.push("on weekends (Saturday and Sunday)");
        } else {
            clauses.push(`on ${formatList(dow.values, (d) => DOW_NAMES[d] || String(d))}`);
        }
    }

    return `${clauses.join(", ")}.`;
}

export function getNextRunDates(parsedCron, count = 10, fromDate = new Date()) {
    const targetCount = Math.max(1, Math.min(25, Math.floor(Number(count) || 10)));
    const results = [];

    const cursor = new Date(fromDate.getTime());
    cursor.setSeconds(0, 0);
    cursor.setMinutes(cursor.getMinutes() + 1);

    const maxIterations = 525600 * 4;
    let iterations = 0;

    while (results.length < targetCount && iterations < maxIterations) {
        iterations += 1;

        const month = cursor.getMonth() + 1;
        if (!parsedCron.month.set.has(month)) {
            cursor.setMonth(cursor.getMonth() + 1, 1);
            cursor.setHours(0, 0, 0, 0);
            continue;
        }

        const domMatch = parsedCron.dom.set.has(cursor.getDate());
        const dowMatch = parsedCron.dow.set.has(cursor.getDay());
        const dayMatches =
            parsedCron.dom.isWildcard && parsedCron.dow.isWildcard
                ? true
                : parsedCron.dom.isWildcard
                    ? dowMatch
                    : parsedCron.dow.isWildcard
                        ? domMatch
                        : domMatch || dowMatch;

        if (!dayMatches) {
            cursor.setDate(cursor.getDate() + 1);
            cursor.setHours(0, 0, 0, 0);
            continue;
        }

        if (!parsedCron.hour.set.has(cursor.getHours())) {
            cursor.setHours(cursor.getHours() + 1, 0, 0, 0);
            continue;
        }

        if (!parsedCron.minute.set.has(cursor.getMinutes())) {
            cursor.setMinutes(cursor.getMinutes() + 1, 0, 0);
            continue;
        }

        results.push(new Date(cursor.getTime()));
        cursor.setMinutes(cursor.getMinutes() + 1, 0, 0);
    }

    return results;
}
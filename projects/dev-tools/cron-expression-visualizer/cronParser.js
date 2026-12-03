export const PRESET_EXPRESSIONS = Object.freeze({
    "@yearly": "0 0 1 1 *",
    "@annually": "0 0 1 1 *",
    "@monthly": "0 0 1 * *",
    "@weekly": "0 0 * * 0",
    "@daily": "0 0 * * *",
    "@midnight": "0 0 * * *",
    "@hourly": "0 * * * *",
});

const MONTH_NAMES = Object.freeze({
    jan: 1,
    feb: 2,
    mar: 3,
    apr: 4,
    may: 5,
    jun: 6,
    jul: 7,
    aug: 8,
    sep: 9,
    oct: 10,
    nov: 11,
    dec: 12,
});

const WEEKDAY_NAMES = Object.freeze({
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
});

const MONTH_LABELS = [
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
];

const WEEKDAY_LABELS = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
];

const FIELD_SPECS = Object.freeze([
    { name: "minute", label: "Minute", min: 0, max: 59, aliases: null },
    { name: "hour", label: "Hour", min: 0, max: 23, aliases: null },
    { name: "dayOfMonth", label: "Day of Month", min: 1, max: 31, aliases: null },
    { name: "month", label: "Month", min: 1, max: 12, aliases: MONTH_NAMES },
    { name: "dayOfWeek", label: "Day of Week", min: 0, max: 7, aliases: WEEKDAY_NAMES },
]);

function parseTokenValue(rawToken, spec) {
    const normalized = rawToken.trim().toLowerCase();
    if (!normalized) {
        throw new Error(`Empty value in ${spec.name} field.`);
    }

    if (spec.aliases && Object.prototype.hasOwnProperty.call(spec.aliases, normalized)) {
        return spec.aliases[normalized];
    }

    if (!/^\d+$/.test(normalized)) {
        throw new Error(`Invalid token "${rawToken}" in ${spec.name} field.`);
    }

    const num = Number(normalized);
    if (num < spec.min || num > spec.max) {
        throw new RangeError(
            `Value ${num} out of bounds (${spec.min}-${spec.max}) for ${spec.name} field.`
        );
    }

    return num;
}

function parseField(rawField, spec) {
    const field = rawField.trim();
    if (!field) {
        throw new Error(`Missing ${spec.name} field.`);
    }

    const isWildcard = field === "*";
    const values = new Set();
    const segments = field.split(",");

    for (const segment of segments) {
        if (!segment.trim()) {
            throw new Error(`Invalid empty list segment in ${spec.name} field.`);
        }

        const slashParts = segment.split("/");
        if (slashParts.length > 2) {
            throw new Error(`Invalid step syntax "${segment}" in ${spec.name} field.`);
        }

        const rangePart = slashParts[0].trim();
        const stepPart = slashParts[1] !== undefined ? slashParts[1].trim() : null;

        let step = 1;
        if (stepPart !== null) {
            if (!/^\d+$/.test(stepPart) || Number(stepPart) <= 0) {
                throw new RangeError(
                    `Invalid step "${stepPart}" in ${spec.name} field: step must be a positive integer.`
                );
            }
            step = Number(stepPart);
        }

        let start;
        let end;

        if (rangePart === "*") {
            start = spec.min;
            end = spec.name === "dayOfWeek" ? 6 : spec.max;
        } else if (rangePart.includes("-")) {
            const bounds = rangePart.split("-");
            if (bounds.length !== 2) {
                throw new Error(`Invalid range "${rangePart}" in ${spec.name} field.`);
            }
            start = parseTokenValue(bounds[0], spec);
            end = parseTokenValue(bounds[1], spec);

            if (spec.name === "dayOfWeek" && end === 7 && start <= 6) {
                end = 6;
                values.add(0);
            }

            if (start > end) {
                throw new RangeError(
                    `Invalid range ${start}-${end} in ${spec.name} field: start cannot exceed end.`
                );
            }
        } else {
            start = parseTokenValue(rangePart, spec);
            end = stepPart !== null ? (spec.name === "dayOfWeek" ? 6 : spec.max) : start;
        }

        for (let current = start; current <= end; current += step) {
            const normalizedVal = spec.name === "dayOfWeek" && current === 7 ? 0 : current;
            values.add(normalizedVal);
        }
    }

    const sorted = [...values].sort((a, b) => a - b);
    return {
        raw: field,
        isWildcard,
        values: sorted,
        set: new Set(sorted),
    };
}

function validateCalendarReachability(dayOfMonthField, monthField) {
    if (dayOfMonthField.isWildcard || monthField.isWildcard) {
        return;
    }

    const maxDaysPerMonth = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const reachable = monthField.values.some((month) =>
        dayOfMonthField.values.some((day) => day <= maxDaysPerMonth[month])
    );

    if (!reachable) {
        throw new RangeError(
            "Impossible calendar combination: selected day-of-month never occurs in selected month(s)."
        );
    }
}

export function parseCronExpression(expression) {
    if (typeof expression !== "string" || !expression.trim()) {
        throw new Error("Cron expression must be a non-empty string.");
    }

    const trimmed = expression.trim();
    const presetKey = trimmed.toLowerCase();
    const resolved = Object.prototype.hasOwnProperty.call(PRESET_EXPRESSIONS, presetKey)
        ? PRESET_EXPRESSIONS[presetKey]
        : trimmed;

    const parts = resolved.split(/\s+/);
    if (parts.length !== 5) {
        throw new Error(
            `Expected 5 space-separated fields (minute hour day-of-month month day-of-week), received ${parts.length}.`
        );
    }

    const minute = parseField(parts[0], FIELD_SPECS[0]);
    const hour = parseField(parts[1], FIELD_SPECS[1]);
    const dayOfMonth = parseField(parts[2], FIELD_SPECS[2]);
    const month = parseField(parts[3], FIELD_SPECS[3]);
    const dayOfWeek = parseField(parts[4], FIELD_SPECS[4]);

    validateCalendarReachability(dayOfMonth, month);

    return {
        source: trimmed,
        normalized: parts.join(" "),
        preset: resolved !== trimmed ? presetKey : null,
        fields: {
            minute,
            hour,
            dayOfMonth,
            month,
            dayOfWeek,
        },
    };
}

function pad2(num) {
    return String(num).padStart(2, "0");
}

function formatList(items, formatter = (v) => String(v)) {
    const formatted = items.map(formatter);
    if (formatted.length === 1) return formatted[0];
    if (formatted.length === 2) return `${formatted[0]} and ${formatted[1]}`;
    return `${formatted.slice(0, -1).join(", ")}, and ${formatted[formatted.length - 1]}`;
}

export function describeCronExpression(expression) {
    const parsed =
        typeof expression === "string" ? parseCronExpression(expression) : expression;
    const { minute, hour, dayOfMonth, month, dayOfWeek } = parsed.fields;

    const segments = [];

    if (minute.isWildcard && hour.isWildcard) {
        segments.push("Every minute");
    } else if (minute.raw.startsWith("*/") && hour.isWildcard) {
        segments.push(`Every ${minute.raw.slice(2)} minutes`);
    } else if (minute.values.length === 1 && hour.values.length === 1) {
        segments.push(`At ${pad2(hour.values[0])}:${pad2(minute.values[0])}`);
    } else if (minute.values.length === 1 && hour.isWildcard) {
        segments.push(`At minute ${pad2(minute.values[0])} of every hour`);
    } else if (minute.values.length === 1 && hour.raw.startsWith("*/")) {
        segments.push(
            `At minute ${pad2(minute.values[0])} past every ${hour.raw.slice(2)} hours`
        );
    } else {
        const minText = minute.isWildcard
            ? "every minute"
            : `minute ${formatList(minute.values, pad2)}`;
        const hourText = hour.isWildcard
            ? "every hour"
            : `hour ${formatList(hour.values, pad2)}`;
        segments.push(`At ${minText} past ${hourText}`);
    }

    if (!dayOfMonth.isWildcard && !dayOfWeek.isWildcard) {
        segments.push(
            `on day ${formatList(dayOfMonth.values)} of the month or on ${formatList(
                dayOfWeek.values,
                (d) => WEEKDAY_LABELS[d]
            )}`
        );
    } else if (!dayOfMonth.isWildcard) {
        segments.push(`on day ${formatList(dayOfMonth.values)} of the month`);
    } else if (!dayOfWeek.isWildcard) {
        segments.push(
            `on ${formatList(dayOfWeek.values, (d) => WEEKDAY_LABELS[d])}`
        );
    }

    if (!month.isWildcard) {
        segments.push(`in ${formatList(month.values, (m) => MONTH_LABELS[m])}`);
    }

    return `${segments.join(" ")}.`;
}

function matchesDay(fields, year, month, dayOfMonth, dayOfWeek) {
    const domWild = fields.dayOfMonth.isWildcard;
    const dowWild = fields.dayOfWeek.isWildcard;
    const domMatch = fields.dayOfMonth.set.has(dayOfMonth);
    const dowMatch = fields.dayOfWeek.set.has(dayOfWeek);

    if (domWild && dowWild) return true;
    if (domWild) return dowMatch;
    if (dowWild) return domMatch;
    return domMatch || dowMatch;
}

export function getNextRunDates(expression, options = {}) {
    const parsed =
        typeof expression === "string" ? parseCronExpression(expression) : expression;
    const count = Math.max(1, Math.min(100, Number(options.count ?? 10)));
    const useUtc = options.timezone === "UTC";
    const startFrom = options.fromDate ? new Date(options.fromDate) : new Date();

    if (Number.isNaN(startFrom.getTime())) {
        throw new Error("Invalid start date provided.");
    }

    const cursor = new Date(startFrom.getTime());
    if (useUtc) {
        cursor.setUTCSeconds(0, 0);
        cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
    } else {
        cursor.setSeconds(0, 0);
        cursor.setMinutes(cursor.getMinutes() + 1);
    }

    const { fields } = parsed;
    const results = [];
    const maxYear = (useUtc ? cursor.getUTCFullYear() : cursor.getFullYear()) + 8;

    while (results.length < count) {
        const year = useUtc ? cursor.getUTCFullYear() : cursor.getFullYear();
        if (year > maxYear) {
            break;
        }

        const month = (useUtc ? cursor.getUTCMonth() : cursor.getMonth()) + 1;
        if (!fields.month.set.has(month)) {
            if (useUtc) {
                cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
                cursor.setUTCHours(0, 0, 0, 0);
            } else {
                cursor.setMonth(cursor.getMonth() + 1, 1);
                cursor.setHours(0, 0, 0, 0);
            }
            continue;
        }

        const dayOfMonth = useUtc ? cursor.getUTCDate() : cursor.getDate();
        const dayOfWeek = useUtc ? cursor.getUTCDay() : cursor.getDay();
        if (!matchesDay(fields, year, month, dayOfMonth, dayOfWeek)) {
            if (useUtc) {
                cursor.setUTCDate(cursor.getUTCDate() + 1);
                cursor.setUTCHours(0, 0, 0, 0);
            } else {
                cursor.setDate(cursor.getDate() + 1);
                cursor.setHours(0, 0, 0, 0);
            }
            continue;
        }

        const hour = useUtc ? cursor.getUTCHours() : cursor.getHours();
        if (!fields.hour.set.has(hour)) {
            if (useUtc) {
                cursor.setUTCHours(cursor.getUTCHours() + 1, 0, 0, 0);
            } else {
                cursor.setHours(cursor.getHours() + 1, 0, 0, 0);
            }
            continue;
        }

        const minute = useUtc ? cursor.getUTCMinutes() : cursor.getMinutes();
        if (!fields.minute.set.has(minute)) {
            if (useUtc) {
                cursor.setUTCMinutes(cursor.getUTCMinutes() + 1, 0, 0);
            } else {
                cursor.setMinutes(cursor.getMinutes() + 1, 0, 0);
            }
            continue;
        }

        results.push(new Date(cursor.getTime()));

        if (useUtc) {
            cursor.setUTCMinutes(cursor.getUTCMinutes() + 1, 0, 0);
        } else {
            cursor.setMinutes(cursor.getMinutes() + 1, 0, 0);
        }
    }

    return results;
}
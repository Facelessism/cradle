import {
    parseCronExpression,
    describeCronExpression,
    getNextRunDates,
} from "./cronParser.js";

const STORAGE_KEY = "cradle:cron-expression-visualizer:state";

const FIELD_METADATA = [
    { key: "minute", title: "Minute", range: "0–59" },
    { key: "hour", title: "Hour", range: "0–23" },
    { key: "dayOfMonth", title: "Day of Month", range: "1–31" },
    { key: "month", title: "Month", range: "1–12" },
    { key: "dayOfWeek", title: "Day of Week", range: "0–6 (Sun–Sat)" },
];

function loadSavedState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function saveState(expression, timezone) {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ expression, timezone })
        );
    } catch {
        // Ignore storage quota or private mode restrictions
    }
}

function formatRunDate(date, timezone) {
    if (timezone === "UTC") {
        return `${date.toISOString().replace("T", " ").slice(0, 16)} UTC`;
    }

    return new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).format(date);
}

function renderFields(container, parsed) {
    container.replaceChildren();

    for (const meta of FIELD_METADATA) {
        const field = parsed.fields[meta.key];
        const row = document.createElement("div");
        row.className = "field-row";

        const top = document.createElement("div");
        top.className = "field-row-top";

        const titleEl = document.createElement("span");
        titleEl.className = "field-title";
        titleEl.textContent = `${meta.title} (${meta.range})`;

        const tokenEl = document.createElement("code");
        tokenEl.className = "field-token";
        tokenEl.textContent = field.raw;

        top.append(titleEl, tokenEl);

        const valuesEl = document.createElement("div");
        valuesEl.className = "field-values";
        valuesEl.textContent = field.isWildcard
            ? "All allowed values"
            : `Active: ${field.values.join(", ")}`;

        row.append(top, valuesEl);
        container.appendChild(row);
    }
}

function renderRuns(listEl, dates, timezone) {
    listEl.replaceChildren();

    if (dates.length === 0) {
        const emptyItem = document.createElement("li");
        emptyItem.textContent = "No matching runs found within the next 8 years.";
        listEl.appendChild(emptyItem);
        return;
    }

    for (const date of dates) {
        const item = document.createElement("li");
        item.textContent = formatRunDate(date, timezone);
        listEl.appendChild(item);
    }
}

function init() {
    const inputEl = document.getElementById("cron-input");
    const tzSelectEl = document.getElementById("timezone-select");
    const summaryEl = document.getElementById("cron-summary");
    const breakdownEl = document.getElementById("field-breakdown");
    const runsListEl = document.getElementById("next-runs-list");
    const tzBadgeEl = document.getElementById("tz-badge");
    const copyBtn = document.getElementById("copy-cron-btn");
    const chipButtons = document.querySelectorAll(".chip[data-expr]");

    if (!inputEl || !summaryEl || !breakdownEl || !runsListEl) return;

    const saved = loadSavedState();
    if (saved?.expression) {
        inputEl.value = saved.expression;
    }
    if (saved?.timezone && tzSelectEl) {
        tzSelectEl.value = saved.timezone;
    }

    function update() {
        const expr = inputEl.value;
        const timezone = tzSelectEl ? tzSelectEl.value : "LOCAL";
        if (tzBadgeEl) {
            tzBadgeEl.textContent = timezone;
        }

        try {
            const parsed = parseCronExpression(expr);
            const description = describeCronExpression(parsed);
            const nextRuns = getNextRunDates(parsed, { count: 10, timezone });

            summaryEl.classList.remove("is-error");
            summaryEl.textContent = parsed.preset
                ? `${description} (Expanded from ${parsed.preset} -> ${parsed.normalized})`
                : description;

            renderFields(breakdownEl, parsed);
            renderRuns(runsListEl, nextRuns, timezone);
            saveState(expr, timezone);
        } catch (err) {
            summaryEl.classList.add("is-error");
            summaryEl.textContent = err.message;
            breakdownEl.replaceChildren();
            runsListEl.replaceChildren();
        }
    }

    inputEl.addEventListener("input", update);
    tzSelectEl?.addEventListener("change", update);

    chipButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            inputEl.value = btn.dataset.expr || "";
            update();
        });
    });

    copyBtn?.addEventListener("click", async () => {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(inputEl.value.trim());
            const original = copyBtn.textContent;
            copyBtn.textContent = "Copied!";
            setTimeout(() => {
                copyBtn.textContent = original;
            }, 1200);
        }
    });

    update();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
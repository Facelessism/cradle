import {
    parseCronExpression,
    getNextRunDates,
} from "./cronParser.js";

function init() {
    const cronInput = document.getElementById("cron-input");
    const statusBadge = document.getElementById("status-badge");
    const descBanner = document.getElementById("description-banner");
    const expandedFields = document.getElementById("expanded-fields");
    const nextRunsList = document.getElementById("next-runs-list");
    const tzBadge = document.getElementById("tz-badge");
    const copyExprBtn = document.getElementById("copy-expr-btn");
    const presetBtns = document.querySelectorAll(".chip[data-expr]");

    const fieldInputs = [
        document.getElementById("f-minute"),
        document.getElementById("f-hour"),
        document.getElementById("f-dom"),
        document.getElementById("f-month"),
        document.getElementById("f-dow"),
    ];

    if (!cronInput || !descBanner || !expandedFields || !nextRunsList) return;

    if (tzBadge) {
        try {
            tzBadge.textContent = Intl.DateTimeFormat().resolvedOptions().timeZone || "Local TZ";
        } catch {
            tzBadge.textContent = "Local TZ";
        }
    }

    const dateFormatter = new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    });

    function render(syncFields = true) {
        try {
            const parsed = parseCronExpression(cronInput.value);

            if (syncFields) {
                parsed.parts.forEach((part, idx) => {
                    if (fieldInputs[idx]) fieldInputs[idx].value = part;
                });
            }

            if (statusBadge) {
                statusBadge.className = "badge is-ok";
                statusBadge.textContent = "Valid";
            }
            descBanner.classList.remove("is-error");
            descBanner.textContent = parsed.description;

            expandedFields.replaceChildren();
            const summaryRows = [
                ["Minute", parsed.minute],
                ["Hour", parsed.hour],
                ["Day of Month", parsed.dom],
                ["Month", parsed.month],
                ["Day of Week", parsed.dow],
            ];
            for (const [label, field] of summaryRows) {
                const row = document.createElement("div");
                row.className = "expanded-row";
                const keyEl = document.createElement("strong");
                keyEl.textContent = label;
                const valEl = document.createElement("span");
                valEl.textContent = field.isWildcard
                    ? "Any (*)"
                    : field.values.length > 14
                        ? `${field.values.slice(0, 12).join(", ")} … (+${field.values.length - 12})`
                        : field.values.join(", ");
                row.append(keyEl, valEl);
                expandedFields.appendChild(row);
            }

            const runs = getNextRunDates(parsed, 10, new Date());
            nextRunsList.replaceChildren();
            if (runs.length === 0) {
                const li = document.createElement("li");
                li.textContent = "No matching execution found within the next 4 years.";
                nextRunsList.appendChild(li);
            } else {
                for (const dt of runs) {
                    const li = document.createElement("li");
                    li.textContent = dateFormatter.format(dt);
                    nextRunsList.appendChild(li);
                }
            }
        } catch (err) {
            if (statusBadge) {
                statusBadge.className = "badge is-error";
                statusBadge.textContent = "Invalid";
            }
            descBanner.classList.add("is-error");
            descBanner.textContent = err.message;
            expandedFields.replaceChildren();
            nextRunsList.replaceChildren();
        }
    }

    cronInput.addEventListener("input", () => render(true));

    fieldInputs.forEach((input) => {
        input?.addEventListener("input", () => {
            const combined = fieldInputs.map((el) => (el?.value || "*").trim() || "*").join(" ");
            cronInput.value = combined;
            render(false);
        });
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            cronInput.value = btn.dataset.expr || "0 9 * * 1-5";
            render(true);
        });
    });

    copyExprBtn?.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(cronInput.value.trim());
            copyExprBtn.textContent = "Copied!";
            setTimeout(() => {
                copyExprBtn.textContent = "Copy Expression";
            }, 1200);
        } catch {
            copyExprBtn.textContent = "Select & Copy";
        }
    });

    render(true);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
import {
    createScopedFocusStore,
    computeRemainingMs,
    startTimer,
    pauseTimer,
    resetTimer,
    updateDurations,
    completeCurrentSession,
    tickTimer,
    computeSessionAnalytics,
    formatDurationClock,
    exportSessionsToCsv,
} from "./focusStore.js";

function triggerDownload(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function init() {
    const store = createScopedFocusStore();
    let state = store.load();
    let intervalId = null;

    const modeTabs = document.querySelectorAll(".mode-tab[data-mode]");
    const clockReadout = document.getElementById("clock-readout");
    const stateBadge = document.getElementById("timer-state-badge");
    const taskInput = document.getElementById("task-input");
    const tagInput = document.getElementById("tag-input");
    const startPauseBtn = document.getElementById("start-pause-btn");
    const completeNowBtn = document.getElementById("complete-now-btn");
    const resetTimerBtn = document.getElementById("reset-timer-btn");
    const focusMinsInput = document.getElementById("focus-mins");
    const shortMinsInput = document.getElementById("short-mins");
    const longMinsInput = document.getElementById("long-mins");

    const kpiToday = document.getElementById("kpi-today");
    const kpiTotal = document.getElementById("kpi-total");
    const kpiCount = document.getElementById("kpi-count");
    const kpiStreak = document.getElementById("kpi-streak");
    const tagBreakdownEl = document.getElementById("tag-breakdown");
    const sessionLogListEl = document.getElementById("session-log-list");
    const exportCsvBtn = document.getElementById("export-csv-btn");
    const exportJsonBtn = document.getElementById("export-json-btn");
    const clearLogsBtn = document.getElementById("clear-logs-btn");

    if (!clockReadout || !startPauseBtn || !sessionLogListEl) return;

    function renderAnalytics() {
        const analytics = computeSessionAnalytics(state.sessions);
        if (kpiToday) kpiToday.textContent = `${analytics.todayFocusMinutes} min`;
        if (kpiTotal) kpiTotal.textContent = `${analytics.totalFocusMinutes} min`;
        if (kpiCount) kpiCount.textContent = String(analytics.totalFocusSessions);
        if (kpiStreak) {
            kpiStreak.textContent = `${analytics.currentStreakDays} day${analytics.currentStreakDays === 1 ? "" : "s"
                }`;
        }

        if (tagBreakdownEl) {
            tagBreakdownEl.replaceChildren();
            for (const item of analytics.tagBreakdown) {
                const row = document.createElement("div");
                row.className = "tag-row";
                const nameSpan = document.createElement("span");
                nameSpan.textContent = `#${item.tag}`;
                const valSpan = document.createElement("span");
                valSpan.textContent = `${item.minutes} min (${Math.round(item.share * 100)}%)`;
                row.append(nameSpan, valSpan);
                tagBreakdownEl.appendChild(row);
            }
        }

        sessionLogListEl.replaceChildren();
        if (state.sessions.length === 0) {
            const empty = document.createElement("div");
            empty.className = "log-item";
            empty.textContent = "No completed focus or break blocks logged yet.";
            sessionLogListEl.appendChild(empty);
            return;
        }

        for (const sess of state.sessions) {
            const card = document.createElement("div");
            card.className = "log-item";

            const top = document.createElement("div");
            top.className = "log-top";
            const titleSpan = document.createElement("span");
            titleSpan.textContent = sess.taskLabel;
            const durSpan = document.createElement("span");
            durSpan.textContent = `${sess.durationMinutes} min`;
            top.append(titleSpan, durSpan);

            const meta = document.createElement("div");
            meta.className = "log-meta";
            meta.textContent = `${sess.mode.toUpperCase()} • #${sess.tag} • ${sess.dateKey}`;

            card.append(top, meta);
            sessionLogListEl.appendChild(card);
        }
    }

    function renderAll(nowMs = Date.now()) {
        const timer = state.activeTimer;
        const remainingMs = computeRemainingMs(timer, nowMs);
        const formattedClock = formatDurationClock(remainingMs);

        clockReadout.textContent = formattedClock;
        document.title =
            timer.status === "running"
                ? `(${formattedClock}) Deep-Work Tracker — Cradle`
                : "Pomodoro & Deep-Work Session Analytics Tracker — Cradle";

        if (stateBadge) {
            stateBadge.textContent = timer.status.toUpperCase();
        }

        startPauseBtn.textContent =
            timer.status === "running"
                ? "Pause"
                : timer.status === "paused"
                    ? "Resume"
                    : "Start";

        modeTabs.forEach((tab) => {
            tab.classList.toggle("is-active", tab.dataset.mode === timer.mode);
        });

        if (taskInput && document.activeElement !== taskInput) {
            taskInput.value = timer.taskLabel;
        }
        if (tagInput && document.activeElement !== tagInput) {
            tagInput.value = timer.tag;
        }
        if (focusMinsInput) focusMinsInput.value = String(state.settings.focusMinutes);
        if (shortMinsInput) shortMinsInput.value = String(state.settings.shortBreakMinutes);
        if (longMinsInput) longMinsInput.value = String(state.settings.longBreakMinutes);

        renderAnalytics();
    }

    function syncTick() {
        const now = Date.now();
        const res = tickTimer(state, now);
        if (res.justCompleted) {
            state = store.save(res.state);
            stopTicker();
        }
        renderAll(now);
    }

    function ensureTicker() {
        if (intervalId !== null) return;
        intervalId = setInterval(syncTick, 250);
    }

    function stopTicker() {
        if (intervalId !== null) {
            clearInterval(intervalId);
            intervalId = null;
        }
    }

    startPauseBtn.addEventListener("click", () => {
        const now = Date.now();
        if (state.activeTimer.status === "running") {
            state = store.save(pauseTimer(state, now));
            stopTicker();
        } else {
            state = store.save(
                startTimer(state, now, {
                    taskLabel: taskInput?.value,
                    tag: tagInput?.value,
                })
            );
            ensureTicker();
        }
        renderAll(now);
    });

    completeNowBtn?.addEventListener("click", () => {
        const now = Date.now();
        state.activeTimer.taskLabel = taskInput?.value.trim() || state.activeTimer.taskLabel;
        state.activeTimer.tag = tagInput?.value.trim() || state.activeTimer.tag;
        const completed = completeCurrentSession(state, now);
        state = store.save(completed.state);
        stopTicker();
        renderAll(now);
    });

    resetTimerBtn?.addEventListener("click", () => {
        stopTicker();
        state = store.save(resetTimer(state));
        renderAll();
    });

    modeTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            stopTicker();
            state = store.save(resetTimer(state, tab.dataset.mode));
            renderAll();
        });
    });

    [focusMinsInput, shortMinsInput, longMinsInput].forEach((input) => {
        input?.addEventListener("change", () => {
            state = store.save(
                updateDurations(state, {
                    focusMinutes: focusMinsInput?.value,
                    shortBreakMinutes: shortMinsInput?.value,
                    longBreakMinutes: longMinsInput?.value,
                })
            );
            renderAll();
        });
    });

    taskInput?.addEventListener("input", () => {
        state.activeTimer.taskLabel = taskInput.value;
        store.save(state);
    });

    tagInput?.addEventListener("input", () => {
        state.activeTimer.tag = tagInput.value;
        store.save(state);
    });

    exportCsvBtn?.addEventListener("click", () => {
        const csv = exportSessionsToCsv(state.sessions);
        triggerDownload(csv, "cradle-deep-work-sessions.csv", "text/csv;charset=utf-8");
    });

    exportJsonBtn?.addEventListener("click", () => {
        const json = JSON.stringify(state.sessions, null, 2);
        triggerDownload(
            json,
            "cradle-deep-work-sessions.json",
            "application/json;charset=utf-8"
        );
    });

    clearLogsBtn?.addEventListener("click", () => {
        state = store.clearSessions(state);
        renderAll();
    });

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
            syncTick();
        }
    });

    if (state.activeTimer.status === "running") {
        syncTick();
        if (state.activeTimer.status === "running") {
            ensureTicker();
        }
    } else {
        renderAll();
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
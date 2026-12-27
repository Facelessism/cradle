import {
    formatLocalDateKey,
    buildRollingCalendarMatrix,
    createHabitRecord,
    toggleHabitDate,
    computeHabitStats,
    aggregateDailyHeatmap,
    parseImportedHabitState,
    createScopedHabitStore,
} from "./habitStore.js";

function init() {
    const store = createScopedHabitStore();
    let state = store.load();
    const todayKey = formatLocalDateKey(new Date());

    const statCurrent = document.getElementById("stat-current-streak");
    const statLongest = document.getElementById("stat-longest-streak");
    const statRate = document.getElementById("stat-rate");
    const statTotal = document.getElementById("stat-total");
    const filterSelect = document.getElementById("habit-filter-select");
    const hoverBadge = document.getElementById("hover-date-badge");
    const heatmapGrid = document.getElementById("heatmap-grid");
    const todayLabel = document.getElementById("today-label");
    const habitsList = document.getElementById("habits-list");
    const addHabitForm = document.getElementById("add-habit-form");
    const habitNameInput = document.getElementById("habit-name-input");
    const habitColorSelect = document.getElementById("habit-color-select");
    const exportJsonBtn = document.getElementById("export-json-btn");
    const importJsonBtn = document.getElementById("import-json-btn");
    const importFileInput = document.getElementById("import-file-input");
    const ioStatus = document.getElementById("io-status");

    if (!heatmapGrid || !habitsList || !filterSelect) return;
    if (todayLabel) todayLabel.textContent = todayKey;

    function render() {
        filterSelect.replaceChildren();
        const allOpt = document.createElement("option");
        allOpt.value = "ALL";
        allOpt.textContent = `All Habits (${state.habits.length})`;
        filterSelect.appendChild(allOpt);
        for (const h of state.habits) {
            const opt = document.createElement("option");
            opt.value = h.id;
            opt.textContent = h.name;
            filterSelect.appendChild(opt);
        }

        if (
            state.selectedHabitId !== "ALL" &&
            !state.habits.some((h) => h.id === state.selectedHabitId)
        ) {
            state.selectedHabitId = "ALL";
        }
        filterSelect.value = state.selectedHabitId;

        const scopedHabits =
            state.selectedHabitId === "ALL"
                ? state.habits
                : state.habits.filter((h) => h.id === state.selectedHabitId);

        const calendar = buildRollingCalendarMatrix({ endDateKey: todayKey, weeks: 52 });
        const heatMatrix = aggregateDailyHeatmap(scopedHabits, calendar);

        heatmapGrid.replaceChildren();
        for (const weekCol of heatMatrix) {
            const colEl = document.createElement("div");
            colEl.className = "week-col";
            for (const cell of weekCol) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = `heat-cell lvl-${cell.level}${cell.isFuture ? " is-future" : ""}`;
                btn.disabled = cell.isFuture;
                btn.setAttribute(
                    "aria-label",
                    `${cell.dateKey}: ${cell.count} habit(s) completed`
                );
                btn.addEventListener("mouseenter", () => {
                    if (hoverBadge) {
                        hoverBadge.textContent = `${cell.dateKey} • ${cell.count} completed`;
                    }
                });
                btn.addEventListener("click", () => {
                    if (cell.isFuture || scopedHabits.length !== 1) return;
                    const idx = state.habits.findIndex((h) => h.id === scopedHabits[0].id);
                    if (idx === -1) return;
                    state.habits[idx] = toggleHabitDate(state.habits[idx], cell.dateKey);
                    store.save(state);
                    render();
                });
                colEl.appendChild(btn);
            }
            heatmapGrid.appendChild(colEl);
        }

        let totalCheckins = 0;
        let maxCurrent = 0;
        let maxLongest = 0;
        let rateSum = 0;

        for (const h of scopedHabits) {
            const s = computeHabitStats(h, { todayKey, windowDays: 30 });
            totalCheckins += s.totalCompleted;
            if (s.currentStreak > maxCurrent) maxCurrent = s.currentStreak;
            if (s.longestStreak > maxLongest) maxLongest = s.longestStreak;
            rateSum += s.completionRate;
        }

        const avgRate = scopedHabits.length > 0 ? Math.round((rateSum / scopedHabits.length) * 100) : 0;
        if (statCurrent) statCurrent.textContent = `${maxCurrent}d`;
        if (statLongest) statLongest.textContent = `${maxLongest}d`;
        if (statRate) statRate.textContent = `${avgRate}%`;
        if (statTotal) statTotal.textContent = String(totalCheckins);

        habitsList.replaceChildren();
        if (state.habits.length === 0) {
            const empty = document.createElement("p");
            empty.textContent = "No habits yet. Add one on the right to start tracking.";
            habitsList.appendChild(empty);
            return;
        }

        for (const habit of state.habits) {
            const s = computeHabitStats(habit, { todayKey, windowDays: 30 });
            const row = document.createElement("div");
            row.className = "habit-row";

            const left = document.createElement("div");
            left.className = "habit-row-left";
            const dot = document.createElement("span");
            dot.className = "color-dot";
            dot.style.backgroundColor = habit.color;

            const textWrap = document.createElement("div");
            const nameEl = document.createElement("div");
            nameEl.className = "habit-name";
            nameEl.textContent = habit.name;
            const metaEl = document.createElement("div");
            metaEl.className = "habit-meta";
            metaEl.textContent = `Streak ${s.currentStreak}d • Best ${s.longestStreak}d • ${Math.round(
                s.completionRate * 100
            )}% (30d)`;
            textWrap.append(nameEl, metaEl);
            left.append(dot, textWrap);

            const actions = document.createElement("div");
            actions.className = "habit-row-actions";

            const toggleBtn = document.createElement("button");
            toggleBtn.type = "button";
            toggleBtn.className = `checkin-btn${s.doneToday ? " is-done" : ""}`;
            toggleBtn.textContent = s.doneToday ? "Done Today" : "Check In";
            toggleBtn.addEventListener("click", () => {
                const idx = state.habits.findIndex((h) => h.id === habit.id);
                if (idx === -1) return;
                state.habits[idx] = toggleHabitDate(state.habits[idx], todayKey);
                store.save(state);
                render();
            });

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "del-btn";
            delBtn.textContent = "×";
            delBtn.setAttribute("aria-label", `Delete habit ${habit.name}`);
            delBtn.addEventListener("click", () => {
                state.habits = state.habits.filter((h) => h.id !== habit.id);
                store.save(state);
                render();
            });

            actions.append(toggleBtn, delBtn);
            row.append(left, actions);
            habitsList.appendChild(row);
        }
    }

    filterSelect.addEventListener("change", () => {
        state.selectedHabitId = filterSelect.value;
        store.save(state);
        render();
    });

    addHabitForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        try {
            const created = createHabitRecord(
                {
                    name: habitNameInput?.value,
                    color: habitColorSelect?.value,
                },
                todayKey
            );
            state.habits.push(created);
            store.save(state);
            if (habitNameInput) habitNameInput.value = "";
            if (ioStatus) ioStatus.textContent = `Added "${created.name}".`;
            render();
        } catch (err) {
            if (ioStatus) ioStatus.textContent = err.message;
        }
    });

    exportJsonBtn?.addEventListener("click", () => {
        const payload = JSON.stringify(state, null, 2);
        const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `cradle-habits-${todayKey}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    importJsonBtn?.addEventListener("click", () => importFileInput?.click());

    importFileInput?.addEventListener("change", async () => {
        const file = importFileInput.files?.[0];
        if (!file) return;
        try {
            const raw = await file.text();
            state = parseImportedHabitState(raw);
            store.save(state);
            if (ioStatus) ioStatus.textContent = `Imported ${state.habits.length} habit(s).`;
            render();
        } catch (err) {
            if (ioStatus) ioStatus.textContent = `Import failed: ${err.message}`;
        } finally {
            importFileInput.value = "";
        }
    });

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
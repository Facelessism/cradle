import {
    formatLocalDateKey,
    parseDateKey,
    getRecentDateKeys,
    computeCurrentStreak,
    computeLongestStreak,
    computeCompletionRate,
    getHabitSummary,
    addHabit,
    removeHabit,
    toggleHabitDate,
    createInitialHabitState,
    createScopedHabitStore,
} from "./streakLogic.js";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function init() {
    const store = createScopedHabitStore();
    const todayKey = formatLocalDateKey();
    let state = store.load(todayKey);

    const statToday = document.getElementById("stat-today");
    const statTotal = document.getElementById("stat-total");
    const statBestStreak = document.getElementById("stat-best-streak");
    const statWeeklyRate = document.getElementById("stat-weekly-rate");
    const todayBadge = document.getElementById("today-badge");
    const addForm = document.getElementById("add-habit-form");
    const nameInput = document.getElementById("habit-name-input");
    const catSelect = document.getElementById("habit-category-select");
    const clearDataBtn = document.getElementById("clear-data-btn");
    const matrixHead = document.getElementById("matrix-head");
    const matrixBody = document.getElementById("matrix-body");

    if (!matrixHead || !matrixBody || !addForm || !nameInput) return;

    const recentDays = getRecentDateKeys(7, todayKey);
    if (todayBadge) todayBadge.textContent = `Today: ${todayKey}`;

    function render() {
        const summary = getHabitSummary(state.habits, todayKey);
        if (statToday) statToday.textContent = `${summary.completedToday} / ${summary.totalHabits}`;
        if (statTotal) statTotal.textContent = String(summary.totalHabits);
        if (statBestStreak) {
            statBestStreak.textContent = `${summary.bestStreak} day${summary.bestStreak === 1 ? "" : "s"}`;
        }
        if (statWeeklyRate) {
            statWeeklyRate.textContent = `${Math.round(summary.avgWeeklyRate * 100)}%`;
        }

        matrixHead.replaceChildren();
        const headRow = document.createElement("tr");
        const thHabit = document.createElement("th");
        thHabit.textContent = "Habit";
        headRow.appendChild(thHabit);

        for (const dateKey of recentDays) {
            const d = parseDateKey(dateKey);
            const th = document.createElement("th");
            th.textContent = `${DAY_NAMES[d.getDay()]} ${d.getDate()}`;
            headRow.appendChild(th);
        }

        ["Streak", "Best", "7d", ""].forEach((label) => {
            const th = document.createElement("th");
            th.textContent = label;
            headRow.appendChild(th);
        });
        matrixHead.appendChild(headRow);

        matrixBody.replaceChildren();
        if (state.habits.length === 0) {
            const emptyRow = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = recentDays.length + 5;
            td.style.color = "var(--text-secondary)";
            td.style.padding = "1.2rem";
            td.textContent = "No habits yet. Add one above to start tracking streaks.";
            emptyRow.appendChild(td);
            matrixBody.appendChild(emptyRow);
            return;
        }

        for (const habit of state.habits) {
            const tr = document.createElement("tr");

            const tdName = document.createElement("td");
            const wrap = document.createElement("div");
            wrap.className = "habit-name-wrap";
            const title = document.createElement("span");
            title.className = "habit-title";
            title.textContent = habit.name;
            const cat = document.createElement("span");
            cat.className = "habit-cat";
            cat.textContent = habit.category;
            wrap.append(title, cat);
            tdName.appendChild(wrap);
            tr.appendChild(tdName);

            for (const dateKey of recentDays) {
                const isDone = habit.completedDates.includes(dateKey);
                const td = document.createElement("td");
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = `day-btn${isDone ? " is-done" : ""}`;
                btn.textContent = isDone ? "✓" : "·";
                btn.setAttribute(
                    "aria-label",
                    `Mark ${habit.name} on ${dateKey} as ${isDone ? "incomplete" : "complete"}`
                );
                btn.setAttribute("aria-pressed", String(isDone));
                btn.addEventListener("click", () => {
                    state = toggleHabitDate(state, habit.id, dateKey);
                    store.save(state);
                    render();
                });
                td.appendChild(btn);
                tr.appendChild(td);
            }

            const currentStreak = computeCurrentStreak(habit.completedDates, todayKey);
            const longestStreak = computeLongestStreak(habit.completedDates);
            const weekly = computeCompletionRate(habit.completedDates, 7, todayKey);

            const tdCur = document.createElement("td");
            tdCur.className = "streak-num";
            tdCur.textContent = `${currentStreak}d`;
            tr.appendChild(tdCur);

            const tdBest = document.createElement("td");
            tdBest.textContent = `${longestStreak}d`;
            tr.appendChild(tdBest);

            const tdRate = document.createElement("td");
            tdRate.textContent = `${Math.round(weekly.rate * 100)}%`;
            tr.appendChild(tdRate);

            const tdDel = document.createElement("td");
            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "del-btn";
            delBtn.textContent = "×";
            delBtn.setAttribute("aria-label", `Delete ${habit.name}`);
            delBtn.addEventListener("click", () => {
                state = removeHabit(state, habit.id);
                store.save(state);
                render();
            });
            tdDel.appendChild(delBtn);
            tr.appendChild(tdDel);

            matrixBody.appendChild(tr);
        }
    }

    addForm.addEventListener("submit", (e) => {
        e.preventDefault();
        try {
            state = addHabit(state, nameInput.value, catSelect?.value || "General");
            nameInput.value = "";
            store.save(state);
            render();
        } catch {
            return;
        }
    });

    clearDataBtn?.addEventListener("click", () => {
        store.clear();
        state = createInitialHabitState(todayKey);
        store.save(state);
        render();
    });

    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
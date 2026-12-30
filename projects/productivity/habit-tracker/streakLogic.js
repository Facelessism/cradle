export const STORAGE_NAMESPACE = "cradle:habit-tracker";
export const HABIT_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;

export function formatLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey) {
    const [y, m, d] = String(dateKey || "").split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftDateKey(dateKey, deltaDays) {
    const date = parseDateKey(dateKey);
    date.setDate(date.getDate() + deltaDays);
    return formatLocalDateKey(date);
}

export function getRecentDateKeys(count = 7, endDateKey = formatLocalDateKey()) {
    const safeCount = Math.max(1, Math.min(90, Math.floor(Number(count) || 7)));
    const keys = [];
    for (let offset = safeCount - 1; offset >= 0; offset -= 1) {
        keys.push(shiftDateKey(endDateKey, -offset));
    }
    return keys;
}

export function computeCurrentStreak(completedDates, todayKey = formatLocalDateKey()) {
    const dateSet = new Set(Array.isArray(completedDates) ? completedDates : []);
    if (dateSet.size === 0) return 0;

    let cursor = dateSet.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
    if (!dateSet.has(cursor)) {
        return 0;
    }

    let streak = 0;
    while (dateSet.has(cursor)) {
        streak += 1;
        cursor = shiftDateKey(cursor, -1);
    }
    return streak;
}

export function computeLongestStreak(completedDates) {
    const uniqueSorted = Array.from(
        new Set(Array.isArray(completedDates) ? completedDates : [])
    ).sort();
    if (uniqueSorted.length === 0) return 0;

    let longest = 1;
    let current = 1;
    for (let i = 1; i < uniqueSorted.length; i += 1) {
        if (shiftDateKey(uniqueSorted[i - 1], 1) === uniqueSorted[i]) {
            current += 1;
            if (current > longest) longest = current;
        } else {
            current = 1;
        }
    }
    return longest;
}

export function computeCompletionRate(completedDates, days = 7, endDateKey = formatLocalDateKey()) {
    const windowKeys = getRecentDateKeys(days, endDateKey);
    const dateSet = new Set(Array.isArray(completedDates) ? completedDates : []);
    const hits = windowKeys.filter((k) => dateSet.has(k)).length;
    return {
        hits,
        total: windowKeys.length,
        rate: windowKeys.length === 0 ? 0 : hits / windowKeys.length,
    };
}

export function createInitialHabitState(todayKey = formatLocalDateKey()) {
    const yesterday = shiftDateKey(todayKey, -1);
    const twoDaysAgo = shiftDateKey(todayKey, -2);
    return {
        version: SCHEMA_VERSION,
        habits: [
            {
                id: "hab-1",
                name: "Read 20 pages",
                category: "Learning",
                color: "#38bdf8",
                completedDates: [twoDaysAgo, yesterday],
            },
            {
                id: "hab-2",
                name: "30m Workout",
                category: "Health",
                color: "#10b981",
                completedDates: [yesterday],
            },
            {
                id: "hab-3",
                name: "Practice DSA / Code",
                category: "Craft",
                color: "#f59e0b",
                completedDates: [twoDaysAgo, yesterday, todayKey],
            },
        ],
    };
}

export function addHabit(state, name, category = "General", color = "#38bdf8") {
    const cleanName = String(name || "").trim();
    if (!cleanName) {
        throw new Error("Habit name cannot be empty.");
    }
    const habit = {
        id: `hab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        category: String(category || "General").trim() || "General",
        color: String(color || "#38bdf8"),
        completedDates: [],
    };
    return {
        ...state,
        habits: [...state.habits, habit],
    };
}

export function removeHabit(state, habitId) {
    return {
        ...state,
        habits: state.habits.filter((h) => h.id !== habitId),
    };
}

export function toggleHabitDate(state, habitId, dateKey = formatLocalDateKey()) {
    return {
        ...state,
        habits: state.habits.map((h) => {
            if (h.id !== habitId) return h;
            const exists = h.completedDates.includes(dateKey);
            const nextDates = exists
                ? h.completedDates.filter((d) => d !== dateKey)
                : [...h.completedDates, dateKey].sort();
            return { ...h, completedDates: nextDates };
        }),
    };
}

export function getHabitSummary(habits, todayKey = formatLocalDateKey()) {
    const list = Array.isArray(habits) ? habits : [];
    const completedToday = list.filter((h) => h.completedDates.includes(todayKey)).length;
    const bestStreak = list.reduce(
        (max, h) => Math.max(max, computeLongestStreak(h.completedDates)),
        0
    );
    const avgWeeklyRate =
        list.length === 0
            ? 0
            : list.reduce((sum, h) => sum + computeCompletionRate(h.completedDates, 7, todayKey).rate, 0) /
            list.length;

    return {
        totalHabits: list.length,
        completedToday,
        bestStreak,
        avgWeeklyRate,
    };
}

export function createScopedHabitStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function save(state) {
        const serialized = JSON.stringify(state);
        memoryFallback = serialized;
        try {
            storage?.setItem(HABIT_STORAGE_KEY, serialized);
        } catch {
            return state;
        }
        return state;
    }

    function load(todayKey = formatLocalDateKey()) {
        try {
            const raw = storage?.getItem(HABIT_STORAGE_KEY) ?? memoryFallback;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.version === SCHEMA_VERSION && Array.isArray(parsed.habits)) {
                    return parsed;
                }
            }
        } catch {
            return createInitialHabitState(todayKey);
        }
        const fresh = createInitialHabitState(todayKey);
        save(fresh);
        return fresh;
    }

    function clear() {
        memoryFallback = null;
        try {
            storage?.removeItem(HABIT_STORAGE_KEY);
        } catch {
            return;
        }
    }

    return {
        storageKey: HABIT_STORAGE_KEY,
        load,
        save,
        clear,
    };
}
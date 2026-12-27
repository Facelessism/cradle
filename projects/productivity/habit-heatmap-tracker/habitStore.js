export const STORAGE_NAMESPACE = "cradle:habit-heatmap-tracker";
export const HABIT_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;

export const DEFAULT_HABIT_COLORS = Object.freeze([
    "#10b981",
    "#38bdf8",
    "#a855f7",
    "#f59e0b",
    "#f43f5e",
]);

export function formatLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

export function parseLocalDateKey(dateKey) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || "").trim());
    if (!match) {
        throw new SyntaxError(`Invalid local date key "${dateKey}": expected YYYY-MM-DD.`);
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const dt = new Date(year, month - 1, day);
    if (
        dt.getFullYear() !== year ||
        dt.getMonth() !== month - 1 ||
        dt.getDate() !== day
    ) {
        throw new RangeError(`Calendar date "${dateKey}" does not exist.`);
    }
    return dt;
}

export function shiftLocalDateKey(dateKey, deltaDays) {
    const dt = parseLocalDateKey(dateKey);
    dt.setDate(dt.getDate() + Math.trunc(Number(deltaDays) || 0));
    return formatLocalDateKey(dt);
}

export function buildRollingCalendarMatrix(options = {}) {
    const endDateKey =
        typeof options.endDateKey === "string"
            ? options.endDateKey
            : formatLocalDateKey(new Date());
    const weeks = Math.max(4, Math.min(53, Math.floor(Number(options.weeks ?? 52))));
    const totalDays = weeks * 7;

    const endDate = parseLocalDateKey(endDateKey);
    const endDayOfWeek = endDate.getDay();
    const trailingPad = 6 - endDayOfWeek;
    const gridEndKey = shiftLocalDateKey(endDateKey, trailingPad);
    const gridStartKey = shiftLocalDateKey(gridEndKey, -(totalDays - 1));

    const matrix = [];
    const flatDays = [];

    for (let w = 0; w < weeks; w += 1) {
        const column = [];
        for (let d = 0; d < 7; d += 1) {
            const offset = w * 7 + d;
            const dateKey = shiftLocalDateKey(gridStartKey, offset);
            const isFuture = dateKey > endDateKey;
            const cell = {
                dateKey,
                weekIndex: w,
                dayOfWeek: d,
                isFuture,
            };
            column.push(cell);
            if (!isFuture) {
                flatDays.push(dateKey);
            }
        }
        matrix.push(column);
    }

    return {
        weeks,
        startDateKey: gridStartKey,
        endDateKey,
        matrix,
        activeDateKeys: flatDays,
    };
}

export function createHabitRecord(input, todayKey = formatLocalDateKey()) {
    const name = String(input?.name || "").trim();
    if (!name) {
        throw new Error("Habit name cannot be empty.");
    }

    const color = String(input?.color || DEFAULT_HABIT_COLORS[0]).trim();
    const completedDates = Array.isArray(input?.completedDates)
        ? [...new Set(input.completedDates.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)))].sort()
        : [];

    return {
        id:
            typeof input?.id === "string" && input.id.trim()
                ? input.id.trim()
                : `habit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        color,
        createdAt:
            typeof input?.createdAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.createdAt)
                ? input.createdAt
                : todayKey,
        completedDates,
    };
}

export function toggleHabitDate(habit, dateKey) {
    parseLocalDateKey(dateKey);
    const nextSet = new Set(habit.completedDates || []);
    if (nextSet.has(dateKey)) {
        nextSet.delete(dateKey);
    } else {
        nextSet.add(dateKey);
    }
    return {
        ...habit,
        completedDates: [...nextSet].sort(),
    };
}

export function computeHabitStats(habit, options = {}) {
    const todayKey =
        typeof options.todayKey === "string"
            ? options.todayKey
            : formatLocalDateKey(new Date());
    const windowDays = Math.max(1, Math.floor(Number(options.windowDays ?? 30)));
    const doneSet = new Set(habit.completedDates || []);

    let currentStreak = 0;
    let cursor = doneSet.has(todayKey) ? todayKey : shiftLocalDateKey(todayKey, -1);
    while (doneSet.has(cursor)) {
        currentStreak += 1;
        cursor = shiftLocalDateKey(cursor, -1);
    }

    const sortedDates = [...doneSet].sort();
    let longestStreak = 0;
    let run = 0;
    let prevKey = null;

    for (const key of sortedDates) {
        if (prevKey && shiftLocalDateKey(prevKey, 1) === key) {
            run += 1;
        } else {
            run = 1;
        }
        if (run > longestStreak) {
            longestStreak = run;
        }
        prevKey = key;
    }

    let completedInWindow = 0;
    for (let i = 0; i < windowDays; i += 1) {
        const dayKey = shiftLocalDateKey(todayKey, -i);
        if (doneSet.has(dayKey)) {
            completedInWindow += 1;
        }
    }

    return {
        totalCompleted: doneSet.size,
        currentStreak,
        longestStreak,
        completedInWindow,
        windowDays,
        completionRate: completedInWindow / windowDays,
        doneToday: doneSet.has(todayKey),
    };
}

export function aggregateDailyHeatmap(habits, calendarMatrix) {
    const totalHabits = Math.max(1, habits.length);
    const countsByDate = new Map();

    for (const habit of habits) {
        for (const dateKey of habit.completedDates || []) {
            countsByDate.set(dateKey, (countsByDate.get(dateKey) || 0) + 1);
        }
    }

    return calendarMatrix.matrix.map((weekCol) =>
        weekCol.map((cell) => {
            const count = cell.isFuture ? 0 : countsByDate.get(cell.dateKey) || 0;
            const ratio = cell.isFuture || habits.length === 0 ? 0 : count / totalHabits;
            let level = 0;
            if (count > 0) {
                if (ratio >= 1) level = 4;
                else if (ratio >= 0.7) level = 3;
                else if (ratio >= 0.4) level = 2;
                else level = 1;
            }
            return {
                ...cell,
                count,
                level,
            };
        })
    );
}

export function buildDefaultHabitState(todayKey = formatLocalDateKey()) {
    const sampleDays = (offsets) => offsets.map((d) => shiftLocalDateKey(todayKey, d));
    return {
        version: SCHEMA_VERSION,
        selectedHabitId: "ALL",
        habits: [
            createHabitRecord(
                {
                    id: "habit-read",
                    name: "Read 20 pages",
                    color: "#10b981",
                    completedDates: sampleDays([0, -1, -2, -3, -5, -6, -7, -10, -11]),
                },
                todayKey
            ),
            createHabitRecord(
                {
                    id: "habit-code",
                    name: "Ship 1 focused commit",
                    color: "#38bdf8",
                    completedDates: sampleDays([0, -1, -2, -4, -5, -8, -9, -12]),
                },
                todayKey
            ),
            createHabitRecord(
                {
                    id: "habit-walk",
                    name: "30-min walk",
                    color: "#a855f7",
                    completedDates: sampleDays([-1, -2, -3, -6, -7, -14]),
                },
                todayKey
            ),
        ],
    };
}

export function parseImportedHabitState(jsonText) {
    const parsed = JSON.parse(jsonText);
    const rawHabits = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.habits)
            ? parsed.habits
            : null;

    if (!rawHabits) {
        throw new Error('Imported JSON must be an array of habits or an object with a "habits" array.');
    }

    return {
        version: SCHEMA_VERSION,
        selectedHabitId: "ALL",
        habits: rawHabits.map((h) => createHabitRecord(h)),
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

    function load() {
        try {
            const raw = storage?.getItem(HABIT_STORAGE_KEY) ?? memoryFallback;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (
                    parsed &&
                    parsed.version === SCHEMA_VERSION &&
                    Array.isArray(parsed.habits)
                ) {
                    parsed.habits = parsed.habits.map((h) => createHabitRecord(h));
                    return parsed;
                }
            }
        } catch {
            return buildDefaultHabitState();
        }

        const fresh = buildDefaultHabitState();
        save(fresh);
        return fresh;
    }

    return {
        storageKey: HABIT_STORAGE_KEY,
        load,
        save,
    };
}
export const STORAGE_NAMESPACE = "cradle:deep-work-tracker";
export const FOCUS_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;

export const SESSION_MODES = Object.freeze({
    focus: { id: "focus", label: "Deep Work Focus", defaultMinutes: 25 },
    shortBreak: { id: "shortBreak", label: "Short Break", defaultMinutes: 5 },
    longBreak: { id: "longBreak", label: "Long Break", defaultMinutes: 15 },
});

export function createDefaultFocusState() {
    return {
        version: SCHEMA_VERSION,
        settings: {
            focusMinutes: 25,
            shortBreakMinutes: 5,
            longBreakMinutes: 15,
        },
        activeTimer: {
            mode: "focus",
            taskLabel: "Architecture & Core Engine Design",
            tag: "engineering",
            durationMs: 25 * 60 * 1000,
            remainingMs: 25 * 60 * 1000,
            startedAt: null,
            endsAt: null,
            status: "idle",
        },
        sessions: [],
    };
}

function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
}

export function getModeDurationMs(settings, mode) {
    const safeSettings = settings || createDefaultFocusState().settings;
    if (mode === "shortBreak") {
        return Math.max(1, Math.min(60, Number(safeSettings.shortBreakMinutes) || 5)) * 60 * 1000;
    }
    if (mode === "longBreak") {
        return Math.max(1, Math.min(90, Number(safeSettings.longBreakMinutes) || 15)) * 60 * 1000;
    }
    return Math.max(1, Math.min(180, Number(safeSettings.focusMinutes) || 25)) * 60 * 1000;
}

export function computeRemainingMs(timer, nowMs = Date.now()) {
    if (!timer || typeof timer !== "object") {
        throw new TypeError("Timer state must be an object.");
    }
    if (timer.status !== "running" || typeof timer.endsAt !== "number") {
        return Math.max(0, Math.floor(Number(timer.remainingMs) || 0));
    }
    return Math.max(0, Math.floor(timer.endsAt - nowMs));
}

export function startTimer(state, nowMs = Date.now(), overrides = {}) {
    const next = cloneState(state);
    const timer = next.activeTimer;

    if (typeof overrides.taskLabel === "string" && overrides.taskLabel.trim()) {
        timer.taskLabel = overrides.taskLabel.trim();
    }
    if (typeof overrides.tag === "string") {
        timer.tag = overrides.tag.trim() || "general";
    }

    if (timer.status === "running" && typeof timer.endsAt === "number") {
        timer.remainingMs = computeRemainingMs(timer, nowMs);
        return next;
    }

    const remaining =
        timer.remainingMs > 0 ? timer.remainingMs : getModeDurationMs(next.settings, timer.mode);
    timer.remainingMs = remaining;
    timer.startedAt = timer.startedAt ?? nowMs;
    timer.endsAt = nowMs + remaining;
    timer.status = "running";

    return next;
}

export function pauseTimer(state, nowMs = Date.now()) {
    const next = cloneState(state);
    const timer = next.activeTimer;
    if (timer.status !== "running") {
        return next;
    }

    timer.remainingMs = computeRemainingMs(timer, nowMs);
    timer.endsAt = null;
    timer.status = "paused";
    return next;
}

export function resetTimer(state, nextMode = null) {
    const next = cloneState(state);
    const mode =
        nextMode && Object.prototype.hasOwnProperty.call(SESSION_MODES, nextMode)
            ? nextMode
            : next.activeTimer.mode;
    const durationMs = getModeDurationMs(next.settings, mode);

    next.activeTimer.mode = mode;
    next.activeTimer.durationMs = durationMs;
    next.activeTimer.remainingMs = durationMs;
    next.activeTimer.startedAt = null;
    next.activeTimer.endsAt = null;
    next.activeTimer.status = "idle";
    return next;
}

export function updateDurations(state, partialSettings) {
    const next = cloneState(state);
    if (partialSettings.focusMinutes !== undefined) {
        next.settings.focusMinutes = Math.max(
            1,
            Math.min(180, Math.floor(Number(partialSettings.focusMinutes) || 25))
        );
    }
    if (partialSettings.shortBreakMinutes !== undefined) {
        next.settings.shortBreakMinutes = Math.max(
            1,
            Math.min(60, Math.floor(Number(partialSettings.shortBreakMinutes) || 5))
        );
    }
    if (partialSettings.longBreakMinutes !== undefined) {
        next.settings.longBreakMinutes = Math.max(
            1,
            Math.min(90, Math.floor(Number(partialSettings.longBreakMinutes) || 15))
        );
    }

    if (next.activeTimer.status === "idle") {
        const durationMs = getModeDurationMs(next.settings, next.activeTimer.mode);
        next.activeTimer.durationMs = durationMs;
        next.activeTimer.remainingMs = durationMs;
    }

    return next;
}

export function completeCurrentSession(state, nowMs = Date.now()) {
    const next = cloneState(state);
    const timer = next.activeTimer;

    const elapsedMs =
        timer.status === "running" && typeof timer.endsAt === "number"
            ? Math.max(0, timer.durationMs - computeRemainingMs(timer, nowMs))
            : Math.max(0, timer.durationMs - timer.remainingMs);

    const recordedMs = elapsedMs > 0 ? elapsedMs : timer.durationMs;
    const startedAtMs = timer.startedAt ?? nowMs - recordedMs;
    const completedIso = new Date(nowMs).toISOString();
    const dateKey = completedIso.slice(0, 10);

    const sessionRecord = {
        id: `sess-${nowMs.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        mode: timer.mode,
        taskLabel: timer.taskLabel.trim() || "Untitled Focus Block",
        tag: timer.tag.trim() || "general",
        durationMs: recordedMs,
        durationMinutes: Math.round((recordedMs / 60000) * 100) / 100,
        startedAt: new Date(startedAtMs).toISOString(),
        completedAt: completedIso,
        dateKey,
    };

    next.sessions.unshift(sessionRecord);

    const nextMode = timer.mode === "focus" ? "shortBreak" : "focus";
    const resetAfter = resetTimer(next, nextMode);

    return {
        state: resetAfter,
        completedSession: sessionRecord,
    };
}

export function tickTimer(state, nowMs = Date.now()) {
    const timer = state.activeTimer;
    if (timer.status !== "running") {
        return {
            state,
            remainingMs: computeRemainingMs(timer, nowMs),
            justCompleted: false,
            completedSession: null,
        };
    }

    const remainingMs = computeRemainingMs(timer, nowMs);
    if (remainingMs <= 0) {
        const completed = completeCurrentSession(state, nowMs);
        return {
            state: completed.state,
            remainingMs: completed.state.activeTimer.remainingMs,
            justCompleted: true,
            completedSession: completed.completedSession,
        };
    }

    return {
        state,
        remainingMs,
        justCompleted: false,
        completedSession: null,
    };
}

export function toLocalDateKey(dateInput) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

export function computeSessionAnalytics(sessions, todayDateKey = toLocalDateKey(new Date())) {
    if (!Array.isArray(sessions) || sessions.length === 0) {
        return {
            totalFocusSessions: 0,
            totalFocusMinutes: 0,
            todayFocusMinutes: 0,
            currentStreakDays: 0,
            tagBreakdown: [],
        };
    }

    const focusSessions = sessions.filter((s) => s.mode === "focus");
    let totalFocusMs = 0;
    let todayFocusMs = 0;
    const tagMap = new Map();
    const activeDates = new Set();

    for (const sess of focusSessions) {
        const dur = Number(sess.durationMs) || 0;
        totalFocusMs += dur;
        const key = sess.dateKey || (sess.completedAt ? sess.completedAt.slice(0, 10) : "");
        if (key) {
            activeDates.add(key);
            if (key === todayDateKey) {
                todayFocusMs += dur;
            }
        }

        const tag = sess.tag || "general";
        tagMap.set(tag, (tagMap.get(tag) || 0) + dur);
    }

    let streak = 0;
    const cursorDate = new Date(`${todayDateKey}T00:00:00Z`);
    if (!Number.isNaN(cursorDate.getTime())) {
        const todayStr = cursorDate.toISOString().slice(0, 10);
        if (!activeDates.has(todayStr)) {
            cursorDate.setUTCDate(cursorDate.getUTCDate() - 1);
        }
        while (activeDates.has(cursorDate.toISOString().slice(0, 10))) {
            streak += 1;
            cursorDate.setUTCDate(cursorDate.getUTCDate() - 1);
        }
    }

    const tagBreakdown = [...tagMap.entries()]
        .map(([tag, ms]) => ({
            tag,
            minutes: Math.round((ms / 60000) * 10) / 10,
            share: totalFocusMs > 0 ? ms / totalFocusMs : 0,
        }))
        .sort((a, b) => b.minutes - a.minutes);

    return {
        totalFocusSessions: focusSessions.length,
        totalFocusMinutes: Math.round((totalFocusMs / 60000) * 10) / 10,
        todayFocusMinutes: Math.round((todayFocusMs / 60000) * 10) / 10,
        currentStreakDays: streak,
        tagBreakdown,
    };
}

export function formatDurationClock(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function exportSessionsToCsv(sessions) {
    const escapeCell = (val) => {
        if (val === null || val === undefined) return "";
        const str = String(val);
        if (/[",\r\n]/.test(str)) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };

    const headers = [
        "id",
        "mode",
        "taskLabel",
        "tag",
        "durationMinutes",
        "startedAt",
        "completedAt",
    ];
    const lines = [headers.join(",")];

    for (const s of sessions || []) {
        lines.push(headers.map((h) => escapeCell(s[h])).join(","));
    }

    return lines.join("\n");
}

export function createScopedFocusStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function load() {
        try {
            const raw = storage?.getItem(FOCUS_STORAGE_KEY) ?? memoryFallback;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.version === SCHEMA_VERSION && parsed.activeTimer && Array.isArray(parsed.sessions)) {
                    return parsed;
                }
            }
        } catch {
            // Fall through to default initialization
        }
        const fresh = createDefaultFocusState();
        save(fresh);
        return fresh;
    }

    function save(state) {
        memoryFallback = JSON.stringify(state);
        try {
            storage?.setItem(FOCUS_STORAGE_KEY, memoryFallback);
        } catch {
            // Ignore restricted storage environments
        }
        return state;
    }

    function clearSessions(state) {
        const next = cloneState(state);
        next.sessions = [];
        return save(next);
    }

    return {
        storageKey: FOCUS_STORAGE_KEY,
        load,
        save,
        clearSessions,
    };
}
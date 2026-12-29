export const STORAGE_NAMESPACE = "cradle:pomodoro-timeblock-lab";
export const TIMER_STORAGE_KEY = `${STORAGE_NAMESPACE}:state`;
export const SCHEMA_VERSION = 1;

export const PHASE_LABELS = Object.freeze({
    focus: "Focus Sprint",
    shortBreak: "Short Break",
    longBreak: "Long Break",
});

export const DEFAULT_DURATIONS_MIN = Object.freeze({
    focus: 25,
    shortBreak: 5,
    longBreak: 15,
    roundsBeforeLongBreak: 4,
});

export function formatLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

export function formatCountdown(remainingMs) {
    const clampedMs = Math.max(0, Math.ceil(Number(remainingMs) / 1000) * 1000);
    const totalSeconds = Math.floor(clampedMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function getPhaseDurationMs(phase, durations = DEFAULT_DURATIONS_MIN) {
    const mins =
        phase === "shortBreak"
            ? durations.shortBreak
            : phase === "longBreak"
                ? durations.longBreak
                : durations.focus;
    return Math.max(1, Math.min(180, Number(mins) || 25)) * 60 * 1000;
}

export function computeNextPhase(currentPhase, completedFocusInCycle, roundsBeforeLongBreak = 4) {
    const cycleLength = Math.max(1, Math.floor(Number(roundsBeforeLongBreak) || 4));
    if (currentPhase === "focus") {
        const nextCount = completedFocusInCycle + 1;
        if (nextCount >= cycleLength) {
            return { nextPhase: "longBreak", nextCompletedInCycle: 0 };
        }
        return { nextPhase: "shortBreak", nextCompletedInCycle: nextCount };
    }
    return {
        nextPhase: "focus",
        nextCompletedInCycle: currentPhase === "longBreak" ? 0 : completedFocusInCycle,
    };
}

export function createInitialTimerState(nowMs = Date.now(), overrides = {}) {
    const durations = {
        ...DEFAULT_DURATIONS_MIN,
        ...(overrides.durations || {}),
    };
    const phase = overrides.phase || "focus";
    const remainingMs = getPhaseDurationMs(phase, durations);

    return {
        version: SCHEMA_VERSION,
        durations,
        phase,
        status: "idle",
        remainingMs,
        targetEndMs: null,
        completedFocusInCycle: 0,
        activeBlockId: null,
        timeBlocks: Array.isArray(overrides.timeBlocks)
            ? overrides.timeBlocks
            : [
                { id: "blk-1", title: "Deep work: core module", targetPomodoros: 2, completedPomodoros: 0 },
                { id: "blk-2", title: "Code review & documentation", targetPomodoros: 1, completedPomodoros: 0 },
            ],
        sessions: Array.isArray(overrides.sessions) ? overrides.sessions : [],
        soundEnabled: overrides.soundEnabled !== false,
        lastUpdatedMs: nowMs,
    };
}

export function startTimer(state, nowMs = Date.now()) {
    if (state.status === "running") {
        return state;
    }
    const safeRemaining = Math.max(0, Number(state.remainingMs));
    const duration = safeRemaining > 0 ? safeRemaining : getPhaseDurationMs(state.phase, state.durations);
    return {
        ...state,
        status: "running",
        remainingMs: duration,
        targetEndMs: nowMs + duration,
        lastUpdatedMs: nowMs,
    };
}

export function pauseTimer(state, nowMs = Date.now()) {
    if (state.status !== "running") {
        return state;
    }
    const remainingMs = state.targetEndMs !== null ? Math.max(0, state.targetEndMs - nowMs) : state.remainingMs;
    return {
        ...state,
        status: "paused",
        remainingMs,
        targetEndMs: null,
        lastUpdatedMs: nowMs,
    };
}

export function resetCurrentPhase(state, nowMs = Date.now()) {
    return {
        ...state,
        status: "idle",
        remainingMs: getPhaseDurationMs(state.phase, state.durations),
        targetEndMs: null,
        lastUpdatedMs: nowMs,
    };
}

export function completeCurrentPhase(state, nowMs = Date.now()) {
    const dateKey = formatLocalDateKey(new Date(nowMs));
    const durationMin = Math.round(getPhaseDurationMs(state.phase, state.durations) / 60000);
    const { nextPhase, nextCompletedInCycle } = computeNextPhase(
        state.phase,
        state.completedFocusInCycle,
        state.durations.roundsBeforeLongBreak
    );

    let nextSessions = state.sessions;
    let nextBlocks = state.timeBlocks;

    if (state.phase === "focus") {
        const activeBlock = state.timeBlocks.find((b) => b.id === state.activeBlockId);
        const sessionEntry = {
            id: `sess-${nowMs.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            dateKey,
            completedAtMs: nowMs,
            phase: "focus",
            durationMin,
            blockId: activeBlock ? activeBlock.id : null,
            blockTitle: activeBlock ? activeBlock.title : "Unassigned Focus",
        };
        nextSessions = [sessionEntry, ...state.sessions].slice(0, 200);

        if (activeBlock) {
            nextBlocks = state.timeBlocks.map((b) =>
                b.id === activeBlock.id
                    ? { ...b, completedPomodoros: b.completedPomodoros + 1 }
                    : b
            );
        }
    }

    return {
        state: {
            ...state,
            phase: nextPhase,
            status: "idle",
            remainingMs: getPhaseDurationMs(nextPhase, state.durations),
            targetEndMs: null,
            completedFocusInCycle: nextCompletedInCycle,
            timeBlocks: nextBlocks,
            sessions: nextSessions,
            lastUpdatedMs: nowMs,
        },
        completedPhase: state.phase,
        nextPhase,
    };
}

export function tickTimer(state, nowMs = Date.now()) {
    if (state.status !== "running" || state.targetEndMs === null) {
        return { state, phaseCompleted: false, completedPhase: null };
    }
    const remainingMs = state.targetEndMs - nowMs;
    if (remainingMs > 0) {
        return {
            state: {
                ...state,
                remainingMs,
                lastUpdatedMs: nowMs,
            },
            phaseCompleted: false,
            completedPhase: null,
        };
    }
    const transitioned = completeCurrentPhase(state, nowMs);
    return {
        state: transitioned.state,
        phaseCompleted: true,
        completedPhase: transitioned.completedPhase,
        nextPhase: transitioned.nextPhase,
    };
}

export function setTimerPhase(state, phase, nowMs = Date.now()) {
    if (!Object.prototype.hasOwnProperty.call(PHASE_LABELS, phase)) {
        return state;
    }
    return {
        ...state,
        phase,
        status: "idle",
        remainingMs: getPhaseDurationMs(phase, state.durations),
        targetEndMs: null,
        lastUpdatedMs: nowMs,
    };
}

export function updateDurations(state, partialDurations, nowMs = Date.now()) {
    const nextDurations = {
        focus: Math.max(1, Math.min(120, Math.floor(Number(partialDurations.focus ?? state.durations.focus)))),
        shortBreak: Math.max(1, Math.min(60, Math.floor(Number(partialDurations.shortBreak ?? state.durations.shortBreak)))),
        longBreak: Math.max(1, Math.min(90, Math.floor(Number(partialDurations.longBreak ?? state.durations.longBreak)))),
        roundsBeforeLongBreak: Math.max(
            1,
            Math.min(10, Math.floor(Number(partialDurations.roundsBeforeLongBreak ?? state.durations.roundsBeforeLongBreak)))
        ),
    };

    return {
        ...state,
        durations: nextDurations,
        remainingMs:
            state.status === "idle"
                ? getPhaseDurationMs(state.phase, nextDurations)
                : state.remainingMs,
        lastUpdatedMs: nowMs,
    };
}

export function addTimeBlock(state, title, targetPomodoros = 2) {
    const cleanTitle = String(title || "").trim();
    if (!cleanTitle) {
        throw new Error("Time-block title cannot be empty.");
    }
    const target = Math.max(1, Math.min(12, Math.floor(Number(targetPomodoros) || 1)));
    const block = {
        id: `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        targetPomodoros: target,
        completedPomodoros: 0,
    };
    return {
        ...state,
        activeBlockId: state.activeBlockId || block.id,
        timeBlocks: [...state.timeBlocks, block],
    };
}

export function removeTimeBlock(state, blockId) {
    const nextBlocks = state.timeBlocks.filter((b) => b.id !== blockId);
    return {
        ...state,
        timeBlocks: nextBlocks,
        activeBlockId: state.activeBlockId === blockId ? null : state.activeBlockId,
    };
}

export function computeDailyStats(sessions, dateKey = formatLocalDateKey()) {
    const todaySessions = (sessions || []).filter((s) => s.dateKey === dateKey && s.phase === "focus");
    const focusMinutes = todaySessions.reduce((sum, s) => sum + (Number(s.durationMin) || 0), 0);
    return {
        dateKey,
        completedCount: todaySessions.length,
        focusMinutes,
    };
}

export function createChimeSynthesizer(audioCtx) {
    return function playChime(isBreak = false) {
        const now = audioCtx.currentTime;
        const notes = isBreak ? [523.25, 659.25, 783.99] : [659.25, 880.0];
        notes.forEach((freq, idx) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            const t0 = now + idx * 0.14;
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, t0);
            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.linearRampToValueAtTime(0.22, t0 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start(t0);
            osc.stop(t0 + 0.5);
        });
    };
}

export function createScopedTimerStore(storage = globalThis.localStorage) {
    let memoryFallback = null;

    function save(state) {
        const serialized = JSON.stringify(state);
        memoryFallback = serialized;
        try {
            storage?.setItem(TIMER_STORAGE_KEY, serialized);
        } catch {
            return state;
        }
        return state;
    }

    function load(nowMs = Date.now()) {
        try {
            const raw = storage?.getItem(TIMER_STORAGE_KEY) ?? memoryFallback;
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && parsed.version === SCHEMA_VERSION && parsed.durations) {
                    return parsed;
                }
            }
        } catch {
            return createInitialTimerState(nowMs);
        }
        const fresh = createInitialTimerState(nowMs);
        save(fresh);
        return fresh;
    }

    function clear() {
        memoryFallback = null;
        try {
            storage?.removeItem(TIMER_STORAGE_KEY);
        } catch {
            return;
        }
    }

    return {
        storageKey: TIMER_STORAGE_KEY,
        load,
        save,
        clear,
    };
}
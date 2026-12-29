import {
    PHASE_LABELS,
    formatCountdown,
    getPhaseDurationMs,
    startTimer,
    pauseTimer,
    resetCurrentPhase,
    completeCurrentPhase,
    tickTimer,
    setTimerPhase,
    updateDurations,
    addTimeBlock,
    removeTimeBlock,
    computeDailyStats,
    createChimeSynthesizer,
    createScopedTimerStore,
    createInitialTimerState,
} from "./timerStore.js";

function init() {
    const store = createScopedTimerStore();
    let state = store.load(Date.now());
    let audioCtx = null;
    let playChime = null;
    let tickerId = null;

    const phaseTabs = document.querySelectorAll(".phase-tab[data-phase]");
    const phaseBadge = document.getElementById("phase-badge");
    const countdownText = document.getElementById("countdown-text");
    const cycleIndicator = document.getElementById("cycle-indicator");
    const progressFill = document.getElementById("progress-fill");
    const startPauseBtn = document.getElementById("start-pause-btn");
    const resetBtn = document.getElementById("reset-btn");
    const skipBtn = document.getElementById("skip-btn");
    const durFocus = document.getElementById("dur-focus");
    const durShort = document.getElementById("dur-short");
    const durLong = document.getElementById("dur-long");
    const durRounds = document.getElementById("dur-rounds");
    const soundToggle = document.getElementById("sound-toggle");
    const todayCount = document.getElementById("today-count");
    const todayMinutes = document.getElementById("today-minutes");
    const addBlockForm = document.getElementById("add-block-form");
    const blockTitleInput = document.getElementById("block-title-input");
    const blockTargetInput = document.getElementById("block-target-input");
    const blocksList = document.getElementById("blocks-list");
    const sessionsList = document.getElementById("sessions-list");
    const clearDataBtn = document.getElementById("clear-data-btn");

    if (!countdownText || !startPauseBtn || !blocksList || !sessionsList) return;

    function ensureAudio() {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!audioCtx) {
            audioCtx = new AudioCtx();
            playChime = createChimeSynthesizer(audioCtx);
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => { });
        }
        return playChime;
    }

    function triggerChimeIfEnabled(completedPhase) {
        if (!state.soundEnabled) return;
        const chime = ensureAudio();
        if (chime) chime(completedPhase === "focus");
    }

    function syncTicker() {
        if (state.status === "running" && tickerId === null) {
            tickerId = setInterval(() => {
                const res = tickTimer(state, Date.now());
                state = res.state;
                if (res.phaseCompleted) {
                    store.save(state);
                    triggerChimeIfEnabled(res.completedPhase);
                    syncTicker();
                }
                render();
            }, 200);
        } else if (state.status !== "running" && tickerId !== null) {
            clearInterval(tickerId);
            tickerId = null;
        }
    }

    function render() {
        const totalMs = getPhaseDurationMs(state.phase, state.durations);
        const pct = Math.max(0, Math.min(100, ((totalMs - state.remainingMs) / totalMs) * 100));

        phaseTabs.forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.phase === state.phase);
        });

        if (phaseBadge) phaseBadge.textContent = PHASE_LABELS[state.phase] || "Focus Sprint";
        countdownText.textContent = formatCountdown(state.remainingMs);
        if (cycleIndicator) {
            cycleIndicator.textContent = `Cycle ${state.completedFocusInCycle} / ${state.durations.roundsBeforeLongBreak} completed`;
        }
        if (progressFill) progressFill.style.width = `${pct.toFixed(1)}%`;
        startPauseBtn.textContent = state.status === "running" ? "Pause" : state.status === "paused" ? "Resume" : "Start";

        if (durFocus) durFocus.value = String(state.durations.focus);
        if (durShort) durShort.value = String(state.durations.shortBreak);
        if (durLong) durLong.value = String(state.durations.longBreak);
        if (durRounds) durRounds.value = String(state.durations.roundsBeforeLongBreak);
        if (soundToggle) soundToggle.checked = Boolean(state.soundEnabled);

        const stats = computeDailyStats(state.sessions);
        if (todayCount) todayCount.textContent = String(stats.completedCount);
        if (todayMinutes) todayMinutes.textContent = `${stats.focusMinutes}m`;

        blocksList.replaceChildren();
        for (const blk of state.timeBlocks) {
            const row = document.createElement("div");
            row.className = `block-item${blk.id === state.activeBlockId ? " is-active" : ""}`;
            row.addEventListener("click", () => {
                state = { ...state, activeBlockId: blk.id };
                store.save(state);
                render();
            });

            const title = document.createElement("span");
            title.className = "block-title";
            title.textContent = blk.title;

            const right = document.createElement("div");
            right.style.display = "flex";
            right.style.alignItems = "center";
            right.style.gap = "0.45rem";

            const meta = document.createElement("span");
            meta.className = "block-meta";
            meta.textContent = `${blk.completedPomodoros}/${blk.targetPomodoros}`;

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.className = "del-btn";
            delBtn.textContent = "×";
            delBtn.setAttribute("aria-label", `Remove ${blk.title}`);
            delBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                state = removeTimeBlock(state, blk.id);
                store.save(state);
                render();
            });

            right.append(meta, delBtn);
            row.append(title, right);
            blocksList.appendChild(row);
        }

        sessionsList.replaceChildren();
        if (state.sessions.length === 0) {
            const empty = document.createElement("div");
            empty.className = "session-item";
            empty.textContent = "No completed focus sprints yet.";
            sessionsList.appendChild(empty);
        } else {
            for (const s of state.sessions.slice(0, 12)) {
                const item = document.createElement("div");
                item.className = "session-item";
                const t = document.createElement("span");
                t.textContent = `${s.dateKey} • ${s.blockTitle}`;
                const d = document.createElement("span");
                d.textContent = `${s.durationMin}m`;
                item.append(t, d);
                sessionsList.appendChild(item);
            }
        }
    }

    phaseTabs.forEach((btn) => {
        btn.addEventListener("click", () => {
            state = setTimerPhase(state, btn.dataset.phase, Date.now());
            store.save(state);
            syncTicker();
            render();
        });
    });

    startPauseBtn.addEventListener("click", () => {
        ensureAudio();
        state = state.status === "running" ? pauseTimer(state, Date.now()) : startTimer(state, Date.now());
        store.save(state);
        syncTicker();
        render();
    });

    resetBtn?.addEventListener("click", () => {
        state = resetCurrentPhase(state, Date.now());
        store.save(state);
        syncTicker();
        render();
    });

    skipBtn?.addEventListener("click", () => {
        const res = completeCurrentPhase(state, Date.now());
        state = res.state;
        store.save(state);
        triggerChimeIfEnabled(res.completedPhase);
        syncTicker();
        render();
    });

    [durFocus, durShort, durLong, durRounds].forEach((el) => {
        el?.addEventListener("change", () => {
            state = updateDurations(
                state,
                {
                    focus: durFocus?.value,
                    shortBreak: durShort?.value,
                    longBreak: durLong?.value,
                    roundsBeforeLongBreak: durRounds?.value,
                },
                Date.now()
            );
            store.save(state);
            render();
        });
    });

    soundToggle?.addEventListener("change", () => {
        state = { ...state, soundEnabled: Boolean(soundToggle.checked) };
        store.save(state);
    });

    addBlockForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        try {
            state = addTimeBlock(state, blockTitleInput?.value, blockTargetInput?.value);
            if (blockTitleInput) blockTitleInput.value = "";
            store.save(state);
            render();
        } catch {
            return;
        }
    });

    clearDataBtn?.addEventListener("click", () => {
        store.clear();
        state = createInitialTimerState(Date.now());
        store.save(state);
        syncTicker();
        render();
    });

    syncTicker();
    render();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
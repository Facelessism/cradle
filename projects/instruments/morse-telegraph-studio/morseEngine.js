export const TEXT_TO_MORSE = Object.freeze({
    A: ".-",
    B: "-...",
    C: "-.-.",
    D: "-..",
    E: ".",
    F: "..-.",
    G: "--.",
    H: "....",
    I: "..",
    J: ".---",
    K: "-.-",
    L: ".-..",
    M: "--",
    N: "-.",
    O: "---",
    P: ".--.",
    Q: "--.-",
    R: ".-.",
    S: "...",
    T: "-",
    U: "..-",
    V: "...-",
    W: ".--",
    X: "-..-",
    Y: "-.--",
    Z: "--..",
    0: "-----",
    1: ".----",
    2: "..---",
    3: "...--",
    4: "....-",
    5: ".....",
    6: "-....",
    7: "--...",
    8: "---..",
    9: "----.",
    ".": ".-.-.-",
    ",": "--..--",
    "?": "..--..",
    "'": ".----.",
    "!": "-.-.--",
    "/": "-..-.",
    "(": "-.--.",
    ")": "-.--.-",
    "&": ".-...",
    ":": "---...",
    ";": "-.-.-.",
    "=": "-...-",
    "+": ".-.-.",
    "-": "-....-",
    _: "..--.-",
    '"': ".-..-.",
    $: "...-..-",
    "@": ".--.-.",
});

export const MORSE_TO_TEXT = Object.freeze(
    Object.fromEntries(
        Object.entries(TEXT_TO_MORSE).map(([char, code]) => [code, char])
    )
);

export const PRESET_MESSAGES = Object.freeze({
    sos: {
        name: "SOS Distress Signal",
        text: "SOS",
    },
    cq: {
        name: "CQ Amateur Call",
        text: "CQ CQ DE CRADLE",
    },
    paris: {
        name: "PARIS Timing Benchmark",
        text: "PARIS",
    },
    pangram: {
        name: "Quick Fox",
        text: "HELLO WORLD 2026",
    },
});

export function computeDitDurationMs(wpm = 18) {
    const safeWpm = Math.max(5, Math.min(60, Number(wpm) || 18));
    return 1200 / safeWpm;
}

export function getMorseTimings(wpm = 18) {
    const ditMs = computeDitDurationMs(wpm);
    return {
        wpm: Math.max(5, Math.min(60, Number(wpm) || 18)),
        ditMs,
        dahMs: ditMs * 3,
        intraCharGapMs: ditMs,
        interCharGapMs: ditMs * 3,
        wordGapMs: ditMs * 7,
    };
}

export function encodeTextToMorse(text) {
    if (typeof text !== "string" || !text.trim()) {
        return "";
    }
    const words = text
        .toUpperCase()
        .trim()
        .split(/\s+/);

    const encodedWords = [];
    for (const word of words) {
        const letters = [];
        for (let i = 0; i < word.length; i += 1) {
            const ch = word[i];
            if (Object.prototype.hasOwnProperty.call(TEXT_TO_MORSE, ch)) {
                letters.push(TEXT_TO_MORSE[ch]);
            }
        }
        if (letters.length > 0) {
            encodedWords.push(letters.join(" "));
        }
    }
    return encodedWords.join(" / ");
}

export function decodeMorseToText(morseInput) {
    if (typeof morseInput !== "string" || !morseInput.trim()) {
        return "";
    }
    const normalized = morseInput
        .trim()
        .replace(/[·•]/g, ".")
        .replace(/[−–—]/g, "-")
        .replace(/\s*\/\s*/g, " / ");

    const words = normalized.split(" / ");
    const decodedWords = words.map((word) => {
        const tokens = word.trim().split(/\s+/).filter(Boolean);
        return tokens
            .map((code) => (Object.prototype.hasOwnProperty.call(MORSE_TO_TEXT, code) ? MORSE_TO_TEXT[code] : "?"))
            .join("");
    });
    return decodedWords.filter(Boolean).join(" ");
}

export function buildTimingTimeline(morseCode, wpm = 18) {
    const timings = getMorseTimings(wpm);
    const segments = [];
    let cursorMs = 0;

    const trimmed = String(morseCode || "").trim();
    if (!trimmed) {
        return { timings, totalDurationMs: 0, segments };
    }

    const words = trimmed.split(/\s*\/\s*/);
    for (let wIdx = 0; wIdx < words.length; wIdx += 1) {
        if (wIdx > 0) {
            segments.push({
                type: "word-gap",
                on: false,
                symbol: "/",
                startMs: cursorMs,
                durationMs: timings.wordGapMs,
            });
            cursorMs += timings.wordGapMs;
        }

        const letters = words[wIdx].trim().split(/\s+/).filter(Boolean);
        for (let lIdx = 0; lIdx < letters.length; lIdx += 1) {
            if (lIdx > 0) {
                segments.push({
                    type: "letter-gap",
                    on: false,
                    symbol: " ",
                    startMs: cursorMs,
                    durationMs: timings.interCharGapMs,
                });
                cursorMs += timings.interCharGapMs;
            }

            const code = letters[lIdx];
            for (let sIdx = 0; sIdx < code.length; sIdx += 1) {
                if (sIdx > 0) {
                    segments.push({
                        type: "intra-gap",
                        on: false,
                        symbol: "",
                        startMs: cursorMs,
                        durationMs: timings.intraCharGapMs,
                    });
                    cursorMs += timings.intraCharGapMs;
                }

                const sym = code[sIdx];
                if (sym === ".") {
                    segments.push({
                        type: "dit",
                        on: true,
                        symbol: ".",
                        startMs: cursorMs,
                        durationMs: timings.ditMs,
                    });
                    cursorMs += timings.ditMs;
                } else if (sym === "-") {
                    segments.push({
                        type: "dah",
                        on: true,
                        symbol: "-",
                        startMs: cursorMs,
                        durationMs: timings.dahMs,
                    });
                    cursorMs += timings.dahMs;
                }
            }
        }
    }

    return {
        timings,
        totalDurationMs: cursorMs,
        segments,
    };
}

export function classifyPressDuration(durationMs, wpm = 18) {
    const { ditMs } = getMorseTimings(wpm);
    const thresholdMs = ditMs * 2.0;
    return durationMs < thresholdMs ? "." : "-";
}

export function classifyGapDuration(gapMs, wpm = 18) {
    const { ditMs } = getMorseTimings(wpm);
    if (gapMs >= ditMs * 5.0) {
        return "word";
    }
    if (gapMs >= ditMs * 2.0) {
        return "letter";
    }
    return "intra";
}

export function createCwAudioPlayer(audioCtx) {
    let activeNodes = [];

    function stopAll() {
        for (const node of activeNodes) {
            try {
                node.stop();
            } catch {
                // already stopped
            }
        }
        activeNodes = [];
    }

    function scheduleTimeline(timeline, frequencyHz = 650, gainLevel = 0.25) {
        stopAll();
        const startCtxTime = audioCtx.currentTime + 0.04;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(frequencyHz, startCtxTime);
        gain.gain.setValueAtTime(0.0001, startCtxTime);

        for (const seg of timeline.segments) {
            if (!seg.on) continue;
            const t0 = startCtxTime + seg.startMs / 1000;
            const t1 = t0 + seg.durationMs / 1000;
            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.linearRampToValueAtTime(gainLevel, t0 + 0.004);
            gain.gain.setValueAtTime(gainLevel, Math.max(t0 + 0.005, t1 - 0.004));
            gain.gain.linearRampToValueAtTime(0.0001, t1);
        }

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(startCtxTime);
        osc.stop(startCtxTime + timeline.totalDurationMs / 1000 + 0.08);
        activeNodes.push(osc);
        return startCtxTime;
    }

    function startTone(frequencyHz = 650, gainLevel = 0.25) {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(frequencyHz, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainLevel, now + 0.005);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);

        return function stopTone() {
            const t = audioCtx.currentTime;
            gain.gain.cancelScheduledValues(t);
            gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
            gain.gain.linearRampToValueAtTime(0.0001, t + 0.008);
            osc.stop(t + 0.02);
        };
    }

    return {
        scheduleTimeline,
        startTone,
        stopAll,
    };
}
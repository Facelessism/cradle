export const REGEX_GOLF_LEVELS = Object.freeze([
    {
        id: 1,
        title: "Warmup: Vowels",
        description: "Match words containing at least two consecutive vowels, and avoid words without them.",
        par: 10,
        hint: "Use a character class [aeiou] with a quantifier or pair.",
        flags: "i",
        mustMatch: ["book", "meet", "loop", "read", "good", "cloud"],
        mustNotMatch: ["cat", "dog", "sky", "rhythm", "crisp", "plan"],
    },
    {
        id: 2,
        title: "Hex Color Codes",
        description: "Match valid 3-digit or 6-digit CSS hex color codes anchored across the full string.",
        par: 22,
        hint: "Combine ^, #, [0-9a-f], alternation or {3} / {6}, and $.",
        flags: "i",
        mustMatch: ["#fff", "#09c", "#38bdf8", "#0F1629", "#a1b2c3", "#000"],
        mustNotMatch: ["fff", "#12", "#1234", "#12345", "#gggggg", "#38bdf80"],
    },
    {
        id: 3,
        title: "Semantic Versions",
        description: "Match core SemVer strings (MAJOR.MINOR.PATCH) without leading 'v' or trailing text.",
        par: 16,
        hint: "Anchor with ^ and $ around \\d+ separated by escaped dots.",
        flags: "",
        mustMatch: ["1.0.0", "2.14.3", "0.0.1", "10.20.30", "1.2.3", "0.1.0"],
        mustNotMatch: ["v1.0.0", "1.0", "1.2.3.4", "1.2.a", "1..0", "1.0.0-beta"],
    },
    {
        id: 4,
        title: "File Extensions: Images",
        description: "Match common image filenames (.png, .jpg, .jpeg, .webp) without matching documents or backups.",
        par: 22,
        hint: "Match an escaped dot followed by an alternation group at the end ($).",
        flags: "i",
        mustMatch: ["avatar.png", "hero.jpg", "photo.jpeg", "banner.webp", "ICON.PNG", "shot.JPG"],
        mustNotMatch: ["notes.txt", "avatar.png.bak", "script.js", "photo.gif", "jpg", "filejpeg"],
    },
    {
        id: 5,
        title: "Repeated Letters",
        description: "Match words that contain any doubled consecutive letter (like 'll' or 'ee').",
        par: 8,
        hint: "Capture a letter with ([a-z]) and reference it immediately with \\1.",
        flags: "i",
        mustMatch: ["coffee", "balloon", "letter", "success", "apple", "moss"],
        mustNotMatch: ["cradle", "planet", "stream", "coding", "matrix", "logic"],
    },
    {
        id: 6,
        title: "24-Hour Time",
        description: "Match valid 24-hour clock timestamps from 00:00 through 23:59.",
        par: 26,
        hint: "Split hours into ([01]\\d|2[0-3]) and minutes into [0-5]\\d.",
        flags: "",
        mustMatch: ["00:00", "08:30", "12:05", "19:59", "23:59", "09:45"],
        mustNotMatch: ["24:00", "25:10", "12:60", "9:30", "12:5", "12:30:00"],
    },
]);

export function compilePlayerRegex(pattern, flags = "") {
    if (typeof pattern !== "string") {
        return { regex: null, error: "Pattern must be a string." };
    }
    if (pattern.length === 0) {
        return { regex: null, error: "Enter a regular expression to test." };
    }
    try {
        const safeFlags = String(flags || "").replace(/g/g, "");
        return { regex: new RegExp(pattern, safeFlags), error: null };
    } catch (err) {
        return { regex: null, error: err.message };
    }
}

export function evaluateLevelAttempt(level, pattern, customFlags = null) {
    const flags = customFlags !== null ? customFlags : level.flags || "";
    const { regex, error } = compilePlayerRegex(pattern, flags);

    if (error || !regex) {
        return {
            valid: false,
            error,
            length: pattern.length,
            par: level.par,
            solved: false,
            underPar: false,
            matchedResults: level.mustMatch.map((text) => ({ text, passed: false, matched: false })),
            rejectedResults: level.mustNotMatch.map((text) => ({ text, passed: false, matched: false })),
            score: 0,
        };
    }

    const matchedResults = level.mustMatch.map((text) => {
        const matched = regex.test(text);
        return { text, matched, passed: matched };
    });

    const rejectedResults = level.mustNotMatch.map((text) => {
        const matched = regex.test(text);
        return { text, matched, passed: !matched };
    });

    const allPassed =
        matchedResults.every((r) => r.passed) &&
        rejectedResults.every((r) => r.passed);

    const length = pattern.length;
    const underPar = allPassed && length <= level.par;
    const passedCount =
        matchedResults.filter((r) => r.passed).length +
        rejectedResults.filter((r) => r.passed).length;
    const totalCount = level.mustMatch.length + level.mustNotMatch.length;

    let score = 0;
    if (allPassed) {
        score = Math.max(100, 300 + (level.par - length) * 20);
    } else {
        score = Math.round((passedCount / Math.max(1, totalCount)) * 100);
    }

    return {
        valid: true,
        error: null,
        length,
        par: level.par,
        solved: allPassed,
        underPar,
        passedCount,
        totalCount,
        matchedResults,
        rejectedResults,
        score,
    };
}
export const DEFAULT_STOP_WORDS = Object.freeze([
    "a",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "by",
    "for",
    "from",
    "has",
    "have",
    "in",
    "is",
    "it",
    "of",
    "on",
    "or",
    "that",
    "the",
    "this",
    "to",
    "was",
    "were",
    "will",
    "with",
]);

const STOP_WORD_SET = new Set(DEFAULT_STOP_WORDS);

export function tokenizeText(text, options = {}) {
    if (typeof text !== "string") {
        return [];
    }
    const removeStopWords = options.removeStopWords !== false;
    const maxNgram = Math.max(1, Math.min(3, Math.floor(Number(options.maxNgram ?? 1))));
    const minTokenLen = Math.max(1, Math.floor(Number(options.minTokenLen ?? 2)));

    const cleaned = text
        .toLowerCase()
        .replace(/[^a-z0-9\s']/g, " ")
        .replace(/'+/g, "");

    const rawWords = cleaned
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= minTokenLen);

    const unigrams = removeStopWords
        ? rawWords.filter((w) => !STOP_WORD_SET.has(w))
        : rawWords;

    if (maxNgram === 1 || unigrams.length === 0) {
        return unigrams;
    }

    const tokens = [...unigrams];
    for (let n = 2; n <= maxNgram; n += 1) {
        for (let i = 0; i <= unigrams.length - n; i += 1) {
            tokens.push(unigrams.slice(i, i + n).join(" "));
        }
    }

    return tokens;
}

function logSumExp(logValues) {
    if (logValues.length === 0) {
        return -Infinity;
    }
    let maxLog = -Infinity;
    for (let i = 0; i < logValues.length; i += 1) {
        if (logValues[i] > maxLog) {
            maxLog = logValues[i];
        }
    }
    let sum = 0;
    for (let i = 0; i < logValues.length; i += 1) {
        sum += Math.exp(logValues[i] - maxLog);
    }
    return maxLog + Math.log(sum);
}

export class MultinomialNaiveBayes {
    constructor(options = {}) {
        this.alpha = Math.max(0.01, Number(options.alpha ?? 1.0));
        this.removeStopWords = options.removeStopWords !== false;
        this.maxNgram = Math.max(1, Math.min(3, Math.floor(Number(options.maxNgram ?? 2))));
        this.classes = [];
        this.vocabulary = new Set();
        this.docCounts = new Map();
        this.tokenTotals = new Map();
        this.classTokenCounts = new Map();
        this.totalDocs = 0;
    }

    train(documents) {
        if (!Array.isArray(documents) || documents.length === 0) {
            throw new Error("Training dataset must be a non-empty array of { label, text } objects.");
        }

        this.vocabulary = new Set();
        this.docCounts = new Map();
        this.tokenTotals = new Map();
        this.classTokenCounts = new Map();
        this.totalDocs = 0;

        for (const doc of documents) {
            if (!doc || typeof doc !== "object") continue;
            const label = String(doc.label || "").trim();
            const text = String(doc.text || "");
            if (!label) continue;

            if (!this.classTokenCounts.has(label)) {
                this.classTokenCounts.set(label, new Map());
                this.docCounts.set(label, 0);
                this.tokenTotals.set(label, 0);
            }

            this.docCounts.set(label, this.docCounts.get(label) + 1);
            this.totalDocs += 1;

            const tokens = tokenizeText(text, {
                removeStopWords: this.removeStopWords,
                maxNgram: this.maxNgram,
            });

            const countsMap = this.classTokenCounts.get(label);
            let totalInClass = this.tokenTotals.get(label);

            for (const tok of tokens) {
                this.vocabulary.add(tok);
                countsMap.set(tok, (countsMap.get(tok) || 0) + 1);
                totalInClass += 1;
            }

            this.tokenTotals.set(label, totalInClass);
        }

        this.classes = [...this.classTokenCounts.keys()].sort();
        if (this.classes.length < 2) {
            throw new Error("Training dataset must contain at least 2 distinct class labels.");
        }

        return {
            classes: this.classes.slice(),
            totalDocs: this.totalDocs,
            vocabularySize: this.vocabulary.size,
        };
    }

    getTokenLogLikelihood(token, label) {
        const countsMap = this.classTokenCounts.get(label);
        const count = countsMap ? countsMap.get(token) || 0 : 0;
        const totalTokens = this.tokenTotals.get(label) || 0;
        const vocabSize = Math.max(1, this.vocabulary.size);
        const numerator = count + this.alpha;
        const denominator = totalTokens + this.alpha * vocabSize;
        return Math.log(numerator / denominator);
    }

    classify(text) {
        if (this.classes.length === 0) {
            throw new Error("Classifier must be trained before calling classify().");
        }

        const tokens = tokenizeText(text, {
            removeStopWords: this.removeStopWords,
            maxNgram: this.maxNgram,
        });

        const logJoints = new Array(this.classes.length);
        const tokenBreakdown = [];

        for (let c = 0; c < this.classes.length; c += 1) {
            const label = this.classes[c];
            const priorProb = (this.docCounts.get(label) || 0) / this.totalDocs;
            let logScore = Math.log(Math.max(1e-12, priorProb));

            for (const tok of tokens) {
                logScore += this.getTokenLogLikelihood(tok, label);
            }
            logJoints[c] = logScore;
        }

        const logNorm = logSumExp(logJoints);
        const probabilities = this.classes
            .map((label, idx) => ({
                label,
                logJoint: logJoints[idx],
                probability: Math.exp(logJoints[idx] - logNorm),
            }))
            .sort((a, b) => b.probability - a.probability);

        const uniqueTokens = [...new Set(tokens)];
        for (const tok of uniqueTokens) {
            const perClass = {};
            for (const label of this.classes) {
                perClass[label] = this.getTokenLogLikelihood(tok, label);
            }
            const inVocab = this.vocabulary.has(tok);
            tokenBreakdown.push({
                token: tok,
                inVocabulary: inVocab,
                logLikelihoods: perClass,
            });
        }

        return {
            predictedLabel: probabilities[0].label,
            confidence: probabilities[0].probability,
            probabilities,
            tokens,
            tokenBreakdown,
        };
    }

    getTopDiscriminativeFeatures(limit = 8) {
        if (this.classes.length < 2) {
            return {};
        }

        const topN = Math.max(1, Math.floor(Number(limit)));
        const result = {};

        for (const targetLabel of this.classes) {
            const otherLabels = this.classes.filter((l) => l !== targetLabel);
            const scored = [];

            for (const token of this.vocabulary) {
                const targetLogP = this.getTokenLogLikelihood(token, targetLabel);
                let maxOtherLogP = -Infinity;
                for (const other of otherLabels) {
                    const otherLogP = this.getTokenLogLikelihood(token, other);
                    if (otherLogP > maxOtherLogP) {
                        maxOtherLogP = otherLogP;
                    }
                }
                const logRatio = targetLogP - maxOtherLogP;
                if (logRatio > 0) {
                    scored.push({
                        token,
                        logLikelihoodRatio: logRatio,
                        countInClass: this.classTokenCounts.get(targetLabel).get(token) || 0,
                    });
                }
            }

            scored.sort((a, b) => b.logLikelihoodRatio - a.logLikelihoodRatio);
            result[targetLabel] = scored.slice(0, topN);
        }

        return result;
    }
}

export const PRESET_DATASETS = Object.freeze({
    spam: {
        name: "Spam vs. Ham Filter",
        sampleInput: "Urgent free prize claim your bank account reward now",
        documents: [
            { label: "spam", text: "win free cash prize claim your reward now" },
            { label: "spam", text: "urgent bank account suspended click link to verify" },
            { label: "spam", text: "congratulations selected for limited time gift card offer" },
            { label: "spam", text: "exclusive discount pills cheap meds fast delivery" },
            { label: "ham", text: "team meeting moved to tuesday morning conference room" },
            { label: "ham", text: "please review the pull request for the api refactor" },
            { label: "ham", text: "lunch plans near the office after standup today" },
            { label: "ham", text: "attached are the quarterly budget spreadsheet notes" },
        ],
    },
    sentiment: {
        name: "Product Sentiment (Positive / Negative)",
        sampleInput: "fast battery life and crisp screen love this laptop",
        documents: [
            { label: "positive", text: "amazing build quality fast performance love this product" },
            { label: "positive", text: "crisp display long battery life totally worth buying" },
            { label: "positive", text: "easy setup reliable software great customer support" },
            { label: "positive", text: "smooth keyboard responsive trackpad very happy purchase" },
            { label: "negative", text: "terrible battery drain overheating fan broke after week" },
            { label: "negative", text: "slow laggy interface constant crashes waste of money" },
            { label: "negative", text: "poor build quality dim screen awful support experience" },
            { label: "negative", text: "defective charger arrived damaged returning this immediately" },
        ],
    },
});
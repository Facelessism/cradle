export const DEFAULT_STOP_WORDS = new Set([
  "a",
  "about",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "been",
  "being",
  "but",
  "by",
  "can",
  "could",
  "did",
  "do",
  "does",
  "for",
  "from",
  "had",
  "has",
  "have",
  "i",
  "if",
  "in",
  "into",
  "is",
  "it",
  "its",
  "just",
  "me",
  "my",
  "of",
  "on",
  "or",
  "our",
  "out",
  "should",
  "so",
  "that",
  "the",
  "their",
  "these",
  "they",
  "this",
  "those",
  "to",
  "up",
  "very",
  "was",
  "we",
  "were",
  "will",
  "with",
  "would",
  "you",
  "your",
]);

/**
 * Deterministically tokenize input text into unigrams and optional bigrams.
 */
export function tokenize(text, options = {}) {
  const {
    removeStopWords = true,
    ngramMax = 1,
    stopWords = DEFAULT_STOP_WORDS,
  } = options;

  const normalized = String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .trim();

  if (!normalized) {
    return [];
  }

  const rawTokens = normalized.split(/\s+/).filter(Boolean);
  const unigrams = removeStopWords
    ? rawTokens.filter(token => !stopWords.has(token))
    : rawTokens;

  const maxN = Math.max(1, Math.min(2, Math.floor(Number(ngramMax) || 1)));
  if (maxN === 1 || unigrams.length < 2) {
    return unigrams;
  }

  const tokens = [...unigrams];
  for (let i = 0; i < unigrams.length - 1; i += 1) {
    tokens.push(`${unigrams[i]} ${unigrams[i + 1]}`);
  }
  return tokens;
}

/**
 * Pure JavaScript Laplace-smoothed Multinomial Naive Bayes classifier.
 */
export class MultinomialNaiveBayes {
  constructor(options = {}) {
    const alpha = Number(options.alpha ?? 1.0);
    if (!Number.isFinite(alpha) || alpha <= 0) {
      throw new RangeError(
        "Laplace smoothing alpha must be a positive finite number."
      );
    }

    this.alpha = alpha;
    this.removeStopWords = options.removeStopWords !== false;
    this.ngramMax = Math.max(
      1,
      Math.min(2, Math.floor(Number(options.ngramMax) || 1))
    );
    this.stopWords =
      options.stopWords instanceof Set ? options.stopWords : DEFAULT_STOP_WORDS;

    this.classes = [];
    this.totalDocs = 0;
    this.classDocCounts = new Map();
    this.classTokenTotals = new Map();
    this.tokenCountsByClass = new Map();
    this.vocabulary = new Set();
    this.isTrained = false;
  }

  fit(samples) {
    if (!Array.isArray(samples) || samples.length === 0) {
      throw new Error(
        "Training samples must be a non-empty array of { text, label }."
      );
    }

    this.totalDocs = 0;
    this.classDocCounts.clear();
    this.classTokenTotals.clear();
    this.tokenCountsByClass.clear();
    this.vocabulary.clear();

    for (const sample of samples) {
      const label = String(sample?.label ?? "").trim();
      if (!label) {
        throw new Error("Each training sample must include a non-empty label.");
      }

      const tokens = tokenize(sample?.text ?? "", {
        removeStopWords: this.removeStopWords,
        ngramMax: this.ngramMax,
        stopWords: this.stopWords,
      });

      this.totalDocs += 1;
      this.classDocCounts.set(label, (this.classDocCounts.get(label) || 0) + 1);

      if (!this.tokenCountsByClass.has(label)) {
        this.tokenCountsByClass.set(label, new Map());
        this.classTokenTotals.set(label, 0);
      }

      const classMap = this.tokenCountsByClass.get(label);
      let classTotal = this.classTokenTotals.get(label);

      for (const token of tokens) {
        this.vocabulary.add(token);
        classMap.set(token, (classMap.get(token) || 0) + 1);
        classTotal += 1;
      }
      this.classTokenTotals.set(label, classTotal);
    }

    this.classes = Array.from(this.classDocCounts.keys()).sort();
    this.isTrained = true;
    return this;
  }

  getSmoothedTokenProbability(token, className) {
    if (!this.isTrained || !this.classDocCounts.has(className)) {
      return 0;
    }
    const vocabSize = Math.max(1, this.vocabulary.size);
    const classCounts = this.tokenCountsByClass.get(className);
    const count = classCounts ? classCounts.get(token) || 0 : 0;
    const total = this.classTokenTotals.get(className) || 0;
    return (count + this.alpha) / (total + this.alpha * vocabSize);
  }

  predict(text) {
    if (!this.isTrained || this.classes.length === 0) {
      throw new Error(
        "Classifier must be trained with fit() before calling predict()."
      );
    }

    const tokens = tokenize(text, {
      removeStopWords: this.removeStopWords,
      ngramMax: this.ngramMax,
      stopWords: this.stopWords,
    });

    const logScores = new Map();
    for (const className of this.classes) {
      const prior = (this.classDocCounts.get(className) || 0) / this.totalDocs;
      let logScore = Math.log(prior);
      for (const token of tokens) {
        logScore += Math.log(
          this.getSmoothedTokenProbability(token, className)
        );
      }
      logScores.set(className, logScore);
    }

    const maxLog = Math.max(...logScores.values());
    const expScores = new Map();
    let sumExp = 0;
    for (const className of this.classes) {
      const expVal = Math.exp(logScores.get(className) - maxLog);
      expScores.set(className, expVal);
      sumExp += expVal;
    }

    const probabilities = {};
    let predictedClass = this.classes[0];
    let bestProb = -1;
    for (const className of this.classes) {
      const prob = expScores.get(className) / sumExp;
      probabilities[className] = prob;
      if (prob > bestProb) {
        bestProb = prob;
        predictedClass = className;
      }
    }

    const otherClasses = this.classes.filter(c => c !== predictedClass);
    const tokenContributions = tokens.map(token => {
      const perClassProb = {};
      for (const className of this.classes) {
        perClassProb[className] = this.getSmoothedTokenProbability(
          token,
          className
        );
      }

      const targetProb = perClassProb[predictedClass];
      let comparatorProb = targetProb;
      if (otherClasses.length > 0) {
        comparatorProb = Math.max(...otherClasses.map(c => perClassProb[c]));
      }

      const logLikelihoodRatio = Math.log(targetProb / comparatorProb);

      return {
        token,
        inVocabulary: this.vocabulary.has(token),
        perClassProb,
        logLikelihoodRatio,
      };
    });

    return {
      predictedClass,
      confidence: bestProb,
      probabilities,
      tokens,
      tokenContributions,
    };
  }

  getTopDiscriminativeNgrams(limit = 8) {
    if (!this.isTrained || this.classes.length === 0) {
      return {};
    }

    const maxItems = Math.max(1, Math.floor(Number(limit) || 8));
    const vocabList = Array.from(this.vocabulary).sort();
    const result = {};

    for (const className of this.classes) {
      const otherClasses = this.classes.filter(c => c !== className);
      const classCounts = this.tokenCountsByClass.get(className);

      const scored = vocabList.map(token => {
        const probInClass = this.getSmoothedTokenProbability(token, className);
        const probOther =
          otherClasses.length > 0
            ? Math.max(
                ...otherClasses.map(other =>
                  this.getSmoothedTokenProbability(token, other)
                )
              )
            : probInClass;
        const score = Math.log(probInClass / probOther);
        return {
          token,
          score,
          probInClass,
          probOther,
          countInClass: classCounts ? classCounts.get(token) || 0 : 0,
        };
      });

      scored.sort((a, b) => {
        if (b.score !== a.score) {
          return b.score - a.score;
        }
        return a.token.localeCompare(b.token);
      });

      result[className] = scored.slice(0, maxItems);
    }

    return result;
  }
}

export const STARTER_DATASETS = {
  spam: {
    name: "Email & SMS Spam Filter",
    defaultQuery:
      "Congratulations! Claim your free cash prize now before offer expires",
    samples: [
      {
        label: "Spam",
        text: "Congratulations you won a free cash prize claim now",
      },
      {
        label: "Spam",
        text: "Urgent limited time offer click link to claim bonus",
      },
      {
        label: "Spam",
        text: "Win instant lottery reward free gift card today",
      },
      {
        label: "Spam",
        text: "Exclusive deal 90 percent off luxury watches buy now",
      },
      {
        label: "Spam",
        text: "Verify your bank account password immediately to avoid suspension",
      },
      {
        label: "Spam",
        text: "Earn fast money working from home guaranteed income",
      },
      {
        label: "Spam",
        text: "Free crypto airdrop claim your reward wallet today",
      },
      {
        label: "Spam",
        text: "Final notice unpaid invoice click here immediately",
      },
      {
        label: "Ham",
        text: "Hey are we still meeting for lunch at noon tomorrow",
      },
      {
        label: "Ham",
        text: "Please review the attached project timeline before Friday",
      },
      {
        label: "Ham",
        text: "Thanks for sending the lecture notes from today class",
      },
      {
        label: "Ham",
        text: "Can you share the repository link for the code review",
      },
      {
        label: "Ham",
        text: "Mom called to ask if you are coming home this weekend",
      },
      {
        label: "Ham",
        text: "The sprint planning meeting moved to conference room B",
      },
      {
        label: "Ham",
        text: "Let me know when the pull request checks finish running",
      },
      {
        label: "Ham",
        text: "Happy birthday hope you have a wonderful evening",
      },
    ],
  },
  sentiment: {
    name: "Product & Movie Sentiment",
    defaultQuery:
      "Amazing build quality and fast shipping, I really loved this product",
    samples: [
      {
        label: "Positive",
        text: "Amazing quality and super fast shipping loved every detail",
      },
      {
        label: "Positive",
        text: "Brilliant screenplay with unforgettable performances and great pacing",
      },
      {
        label: "Positive",
        text: "Battery life is fantastic and the display looks crisp",
      },
      {
        label: "Positive",
        text: "Best purchase this year works smoothly right out of the box",
      },
      {
        label: "Positive",
        text: "Helpful customer support resolved my question within minutes",
      },
      {
        label: "Positive",
        text: "Delightful atmosphere delicious food and friendly staff",
      },
      {
        label: "Positive",
        text: "Clean intuitive interface makes daily workflow effortless",
      },
      {
        label: "Positive",
        text: "Highly recommend this reliable quiet mechanical keyboard",
      },
      {
        label: "Negative",
        text: "Terrible build quality broke after two days complete waste",
      },
      {
        label: "Negative",
        text: "Boring predictable plot with wooden acting and poor audio",
      },
      {
        label: "Negative",
        text: "Arrived damaged and customer service never replied to emails",
      },
      {
        label: "Negative",
        text: "Slow sluggish performance crashes every time I open settings",
      },
      {
        label: "Negative",
        text: "Overpriced cheap plastic feels flimsy and uncomfortable",
      },
      {
        label: "Negative",
        text: "Disappointing experience cold food and long wait times",
      },
      {
        label: "Negative",
        text: "Battery drains rapidly and charger stopped working quickly",
      },
      {
        label: "Negative",
        text: "Confusing setup instructions missing parts in the package",
      },
    ],
  },
};

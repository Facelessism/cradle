import test from "node:test";
import assert from "node:assert/strict";
import {
  MultinomialNaiveBayes,
  STARTER_DATASETS,
  tokenize,
} from "../projects/aiml/naive-bayes-text-lab/naiveBayesEngine.js";

test("tokenize deterministically normalizes, filters stop words, and builds bigrams", () => {
  const unigrams = tokenize("The quick, brown FOX!!", {
    removeStopWords: true,
    ngramMax: 1,
  });
  assert.deepEqual(unigrams, ["quick", "brown", "fox"]);

  const withBigrams = tokenize("Free cash prize!", {
    removeStopWords: true,
    ngramMax: 2,
  });
  assert.deepEqual(withBigrams, [
    "free",
    "cash",
    "prize",
    "free cash",
    "cash prize",
  ]);

  const keepStopWords = tokenize("The cat and the dog", {
    removeStopWords: false,
    ngramMax: 1,
  });
  assert.deepEqual(keepStopWords, ["the", "cat", "and", "the", "dog"]);
});

test("MultinomialNaiveBayes applies Laplace smoothing and classifies spam vs ham", () => {
  const nb = new MultinomialNaiveBayes({
    alpha: 1.0,
    removeStopWords: true,
    ngramMax: 2,
  });
  nb.fit(STARTER_DATASETS.spam.samples);

  const spamPred = nb.predict("Claim your free cash prize reward today");
  assert.equal(spamPred.predictedClass, "Spam");
  assert.ok(spamPred.probabilities.Spam > 0.7);
  assert.ok(
    Math.abs(spamPred.probabilities.Spam + spamPred.probabilities.Ham - 1) <
      1e-9
  );

  const hamPred = nb.predict("Let us review the sprint timeline before lunch");
  assert.equal(hamPred.predictedClass, "Ham");
  assert.ok(hamPred.probabilities.Ham > 0.7);

  // Unseen token should still receive non-zero Laplace-smoothed probability
  const unseenProb = nb.getSmoothedTokenProbability("unseen_xyz_token", "Spam");
  assert.ok(unseenProb > 0);
});

test("MultinomialNaiveBayes exposes per-token log-likelihood ratios and top discriminative n-grams", () => {
  const nb = new MultinomialNaiveBayes({
    alpha: 1.0,
    removeStopWords: true,
    ngramMax: 2,
  });
  nb.fit(STARTER_DATASETS.sentiment.samples);

  const result = nb.predict("Amazing quality and terrible delay");
  assert.equal(result.tokenContributions.length, 7);
  const amazingToken = result.tokenContributions.find(
    t => t.token === "amazing"
  );
  assert.ok(amazingToken);
  assert.ok(Number.isFinite(amazingToken.logLikelihoodRatio));

  const topNgrams = nb.getTopDiscriminativeNgrams(5);
  assert.equal(topNgrams.Positive.length, 5);
  assert.equal(topNgrams.Negative.length, 5);
  assert.ok(topNgrams.Positive[0].score >= topNgrams.Positive[1].score);
  assert.ok(topNgrams.Negative[0].score >= topNgrams.Negative[1].score);
});

test("MultinomialNaiveBayes validates inputs and rejects invalid state", () => {
  assert.throws(() => new MultinomialNaiveBayes({ alpha: 0 }), RangeError);
  const nb = new MultinomialNaiveBayes();
  assert.throws(() => nb.predict("hello"), Error);
  assert.throws(() => nb.fit([]), Error);
});

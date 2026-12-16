import { MultinomialNaiveBayes, STARTER_DATASETS } from "./naiveBayesEngine.js";

const elements = {
  datasetSelect: document.getElementById("dataset-select"),
  alphaRange: document.getElementById("alpha-range"),
  alphaVal: document.getElementById("alpha-val"),
  ngramSelect: document.getElementById("ngram-select"),
  stopwordsToggle: document.getElementById("stopwords-toggle"),
  queryInput: document.getElementById("query-input"),
  predictionBadge: document.getElementById("prediction-badge"),
  probBars: document.getElementById("prob-bars"),
  tokenBreakdown: document.getElementById("token-breakdown"),
  discriminativeGrid: document.getElementById("discriminative-grid"),
  vocabBadge: document.getElementById("vocab-badge"),
  sampleLabelSelect: document.getElementById("sample-label-select"),
  sampleTextInput: document.getElementById("sample-text-input"),
  addSampleForm: document.getElementById("add-sample-form"),
  resetCorpusBtn: document.getElementById("reset-corpus-btn"),
  docCountReadout: document.getElementById("doc-count-readout"),
  vocabSizeReadout: document.getElementById("vocab-size-readout"),
  classesReadout: document.getElementById("classes-readout"),
};

let activeSamples = [];
let classifier = null;

function cloneDatasetSamples(key) {
  const dataset = STARTER_DATASETS[key] || STARTER_DATASETS.spam;
  return dataset.samples.map(item => ({ ...item }));
}

function populateClassSelect(classes) {
  if (!elements.sampleLabelSelect) return;
  const prev = elements.sampleLabelSelect.value;
  elements.sampleLabelSelect.textContent = "";
  for (const className of classes) {
    const option = document.createElement("option");
    option.value = className;
    option.textContent = className;
    elements.sampleLabelSelect.appendChild(option);
  }
  if (classes.includes(prev)) {
    elements.sampleLabelSelect.value = prev;
  }
}

function renderProbabilities(result) {
  if (!elements.probBars) return;
  elements.probBars.textContent = "";

  const entries = Object.entries(result.probabilities).sort(
    (a, b) => b[1] - a[1]
  );
  for (const [className, prob] of entries) {
    const pct = (prob * 100).toFixed(1);

    const row = document.createElement("div");
    row.className = "prob-row";

    const head = document.createElement("div");
    head.className = "prob-row-head";
    const labelSpan = document.createElement("span");
    labelSpan.textContent = className;
    const valSpan = document.createElement("span");
    valSpan.textContent = `${pct}%`;
    head.append(labelSpan, valSpan);

    const track = document.createElement("div");
    track.className = "prob-track";
    const fill = document.createElement("div");
    fill.className = "prob-fill";
    fill.style.width = `${pct}%`;
    track.appendChild(fill);

    row.append(head, track);
    elements.probBars.appendChild(row);
  }
}

function renderTokenBreakdown(result) {
  if (!elements.tokenBreakdown) return;
  elements.tokenBreakdown.textContent = "";

  if (result.tokenContributions.length === 0) {
    const empty = document.createElement("span");
    empty.className = "section-hint";
    empty.textContent =
      "No active tokens after filtering. Type a longer sentence or disable stop-word filtering.";
    elements.tokenBreakdown.appendChild(empty);
    return;
  }

  for (const item of result.tokenContributions) {
    const chip = document.createElement("span");
    const polarity = item.logLikelihoodRatio >= 0 ? "positive" : "negative";
    chip.className = `token-chip ${polarity}`;

    const tokenText = document.createElement("span");
    tokenText.textContent = item.token;

    const llrText = document.createElement("span");
    llrText.className = `token-llr ${polarity}`;
    const sign = item.logLikelihoodRatio >= 0 ? "+" : "";
    llrText.textContent = `${sign}${item.logLikelihoodRatio.toFixed(2)}`;

    chip.append(tokenText, llrText);
    elements.tokenBreakdown.appendChild(chip);
  }
}

function renderDiscriminativeNgrams(topMap) {
  if (!elements.discriminativeGrid) return;
  elements.discriminativeGrid.textContent = "";

  for (const [className, items] of Object.entries(topMap)) {
    const card = document.createElement("section");
    card.className = "class-ngrams";

    const heading = document.createElement("h3");
    heading.textContent = `${className} Indicators`;

    const list = document.createElement("ul");
    list.className = "ngram-list";

    for (const entry of items) {
      const li = document.createElement("li");
      li.className = "ngram-item";

      const tok = document.createElement("span");
      tok.textContent = entry.token;

      const score = document.createElement("span");
      score.className = "ngram-score";
      score.textContent = `+${entry.score.toFixed(2)}`;

      li.append(tok, score);
      list.appendChild(li);
    }

    card.append(heading, list);
    elements.discriminativeGrid.appendChild(card);
  }
}

function classifyCurrentQuery() {
  if (!classifier) return;
  const text = elements.queryInput ? elements.queryInput.value : "";
  const result = classifier.predict(text);
  const pct = (result.confidence * 100).toFixed(1);

  if (elements.predictionBadge) {
    elements.predictionBadge.textContent = `Prediction: ${result.predictedClass} (${pct}%)`;
  }
  renderProbabilities(result);
  renderTokenBreakdown(result);
}

function trainAndRender() {
  const alpha = Number(elements.alphaRange?.value || 1.0);
  const ngramMax = Number(elements.ngramSelect?.value || 2);
  const removeStopWords = Boolean(elements.stopwordsToggle?.checked);

  if (elements.alphaVal) {
    elements.alphaVal.textContent = alpha.toFixed(1);
  }

  classifier = new MultinomialNaiveBayes({
    alpha,
    ngramMax,
    removeStopWords,
  });
  classifier.fit(activeSamples);

  populateClassSelect(classifier.classes);

  if (elements.docCountReadout) {
    elements.docCountReadout.textContent = String(classifier.totalDocs);
  }
  if (elements.vocabSizeReadout) {
    elements.vocabSizeReadout.textContent = String(classifier.vocabulary.size);
  }
  if (elements.classesReadout) {
    elements.classesReadout.textContent = classifier.classes.join(", ");
  }
  if (elements.vocabBadge) {
    elements.vocabBadge.textContent = `Vocab: ${classifier.vocabulary.size} tokens`;
  }

  renderDiscriminativeNgrams(classifier.getTopDiscriminativeNgrams(8));
  classifyCurrentQuery();
}

function loadDataset(key) {
  const dataset = STARTER_DATASETS[key] || STARTER_DATASETS.spam;
  activeSamples = cloneDatasetSamples(key);
  if (elements.queryInput) {
    elements.queryInput.value = dataset.defaultQuery;
  }
  trainAndRender();
}

function bindEvents() {
  elements.datasetSelect?.addEventListener("change", event => {
    loadDataset(event.target.value);
  });

  elements.alphaRange?.addEventListener("input", trainAndRender);
  elements.ngramSelect?.addEventListener("change", trainAndRender);
  elements.stopwordsToggle?.addEventListener("change", trainAndRender);
  elements.queryInput?.addEventListener("input", classifyCurrentQuery);

  elements.addSampleForm?.addEventListener("submit", event => {
    event.preventDefault();
    const label = elements.sampleLabelSelect?.value;
    const text = elements.sampleTextInput?.value.trim();
    if (!label || !text) return;

    activeSamples.push({ label, text });
    if (elements.sampleTextInput) {
      elements.sampleTextInput.value = "";
    }
    trainAndRender();
  });

  elements.resetCorpusBtn?.addEventListener("click", () => {
    const key = elements.datasetSelect?.value || "spam";
    loadDataset(key);
  });
}

if (typeof document !== "undefined") {
  bindEvents();
  loadDataset("spam");
}

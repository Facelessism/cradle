import {
    MultinomialNaiveBayes,
    PRESET_DATASETS,
} from "./naiveBayesEngine.js";

function parseCorpusText(rawText) {
    const lines = rawText.split(/\r?\n/);
    const docs = [];

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const pipeIdx = trimmed.indexOf("|");
        if (pipeIdx === -1) continue;
        const label = trimmed.slice(0, pipeIdx).trim().toLowerCase();
        const text = trimmed.slice(pipeIdx + 1).trim();
        if (label && text) {
            docs.push({ label, text });
        }
    }

    return docs;
}

function serializeCorpus(docs) {
    return docs.map((d) => `${d.label} | ${d.text}`).join("\n");
}

function init() {
    const presetBtns = document.querySelectorAll(".chip[data-preset]");
    const alphaRange = document.getElementById("alpha-range");
    const alphaVal = document.getElementById("alpha-val");
    const ngramSelect = document.getElementById("ngram-select");
    const stopwordsToggle = document.getElementById("stopwords-toggle");
    const testInput = document.getElementById("test-input");
    const corpusInput = document.getElementById("corpus-input");
    const verdictBanner = document.getElementById("verdict-banner");
    const probBars = document.getElementById("prob-bars");
    const tokenTableWrap = document.getElementById("token-table-wrap");
    const modelStatsEl = document.getElementById("model-stats");
    const featuresGrid = document.getElementById("features-grid");

    if (!corpusInput || !testInput || !verdictBanner || !probBars) return;

    function loadPreset(presetKey) {
        const preset = PRESET_DATASETS[presetKey];
        if (!preset) return;
        corpusInput.value = serializeCorpus(preset.documents);
        testInput.value = preset.sampleInput;
        evaluate();
    }

    function evaluate() {
        try {
            const docs = parseCorpusText(corpusInput.value);
            const alpha = Number(alphaRange?.value ?? 1.0);
            const maxNgram = Number(ngramSelect?.value ?? 2);
            const removeStopWords = Boolean(stopwordsToggle?.checked);

            if (alphaVal) {
                alphaVal.textContent = alpha.toFixed(1);
            }

            const model = new MultinomialNaiveBayes({
                alpha,
                maxNgram,
                removeStopWords,
            });

            const summary = model.train(docs);
            const prediction = model.classify(testInput.value);
            const topFeatures = model.getTopDiscriminativeFeatures(6);

            if (modelStatsEl) {
                modelStatsEl.textContent = `Classes: ${summary.classes.join(", ")} • Docs: ${summary.totalDocs} • Vocab: ${summary.vocabularySize} n-grams`;
            }

            verdictBanner.textContent = `Predicted: ${prediction.predictedLabel.toUpperCase()} (${(
                prediction.confidence * 100
            ).toFixed(1)}% posterior confidence)`;

            probBars.replaceChildren();
            for (const item of prediction.probabilities) {
                const row = document.createElement("div");
                row.className = "prob-row";

                const labelSpan = document.createElement("span");
                labelSpan.textContent = item.label;

                const track = document.createElement("div");
                track.className = "bar-track";
                const fill = document.createElement("div");
                fill.className = "bar-fill";
                fill.style.width = `${Math.max(1, item.probability * 100).toFixed(1)}%`;
                track.appendChild(fill);

                const pctSpan = document.createElement("span");
                pctSpan.textContent = `${(item.probability * 100).toFixed(1)}%`;

                row.append(labelSpan, track, pctSpan);
                probBars.appendChild(row);
            }

            if (tokenTableWrap) {
                tokenTableWrap.replaceChildren();
                if (prediction.tokenBreakdown.length > 0) {
                    const table = document.createElement("table");
                    const thead = document.createElement("thead");
                    const headTr = document.createElement("tr");

                    const headers = ["Token / N-Gram", "Seen", ...summary.classes.map((c) => `log P(w|${c})`)];
                    for (const h of headers) {
                        const th = document.createElement("th");
                        th.textContent = h;
                        headTr.appendChild(th);
                    }
                    thead.appendChild(headTr);
                    table.appendChild(thead);

                    const tbody = document.createElement("tbody");
                    for (const rowItem of prediction.tokenBreakdown) {
                        const tr = document.createElement("tr");
                        const tokTd = document.createElement("td");
                        tokTd.textContent = rowItem.token;
                        const seenTd = document.createElement("td");
                        seenTd.textContent = rowItem.inVocabulary ? "Yes" : "OOV";
                        tr.append(tokTd, seenTd);

                        for (const c of summary.classes) {
                            const td = document.createElement("td");
                            td.textContent = rowItem.logLikelihoods[c].toFixed(3);
                            tr.appendChild(td);
                        }
                        tbody.appendChild(tr);
                    }
                    table.appendChild(tbody);
                    tokenTableWrap.appendChild(table);
                }
            }

            if (featuresGrid) {
                featuresGrid.replaceChildren();
                for (const label of summary.classes) {
                    const col = document.createElement("div");
                    col.className = "feature-col";
                    const heading = document.createElement("h4");
                    heading.textContent = label;
                    col.appendChild(heading);

                    for (const feat of topFeatures[label] || []) {
                        const item = document.createElement("div");
                        item.className = "feature-item";
                        const nameSpan = document.createElement("span");
                        nameSpan.textContent = feat.token;
                        const scoreSpan = document.createElement("span");
                        scoreSpan.textContent = `+${feat.logLikelihoodRatio.toFixed(2)}`;
                        item.append(nameSpan, scoreSpan);
                        col.appendChild(item);
                    }
                    featuresGrid.appendChild(col);
                }
            }
        } catch (err) {
            verdictBanner.textContent = err.message;
            probBars.replaceChildren();
            if (tokenTableWrap) tokenTableWrap.replaceChildren();
            if (featuresGrid) featuresGrid.replaceChildren();
        }
    }

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => loadPreset(btn.dataset.preset));
    });

    [alphaRange, ngramSelect, stopwordsToggle, testInput, corpusInput].forEach((el) => {
        el?.addEventListener("input", evaluate);
        el?.addEventListener("change", evaluate);
    });

    loadPreset("spam");
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
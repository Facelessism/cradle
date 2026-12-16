# Naive Bayes Spam & Sentiment Text Classifier — Architecture

## Overview

Interactive, deterministic, client-side Laplace-smoothed Multinomial Naive Bayes text classification lab for Spam vs. Ham and Positive vs. Negative sentiment analysis.

## Purpose & Goals

- Demonstrate Multinomial Naive Bayes text classification directly in the browser without external ML libraries.
- Expose per-token log-likelihood ratios, Laplace-smoothed posterior class probabilities, and top discriminative unigrams/bigrams per class.
- Allow users to adjust Laplace smoothing (`alpha`), stop-word filtering, n-gram range, and custom training samples in real time.

## System / Project Architecture Overview

The mini-project separates pure statistical modeling (`naiveBayesEngine.js`) from DOM rendering and event wiring (`script.js`), styled with Cradle's dark/light CSS tokens (`style.css`) and accessible semantic HTML (`index.html`).

## Folder Structure

- `index.html`: Main UI entry point.
- `style.css`: Responsive dark/light theme styles.
- `naiveBayesEngine.js`: Deterministic tokenizer and Multinomial Naive Bayes engine.
- `script.js`: Interactive DOM controller.
- `thumbnail.svg`: Gallery preview card asset.
- `ARCHITECTURE.md`: Architecture and design documentation.

## Component Breakdown

- `naiveBayesEngine.js`: Exports `DEFAULT_STOP_WORDS`, `tokenize`, `MultinomialNaiveBayes`, and `STARTER_DATASETS`.
- `script.js`: Manages active corpus state, retrains `MultinomialNaiveBayes` on hyperparameter/corpus changes, and renders probability bars, token chips, and discriminative n-gram lists.
- `index.html`: Provides accessible form controls, live prediction badges (`aria-live="polite"`), and Cradle `BackToHome` + theme toggle navigation.
- `style.css`: Implements responsive 2-column grid layout and `--bg-surface` / `--text-primary` / `--accent-color` theme variables.

## Data Flow / Execution Flow

1. On load, `script.js` clones `STARTER_DATASETS.spam` and trains `MultinomialNaiveBayes`.
2. User edits to `alpha`, n-gram range, stop-word toggle, or custom training samples trigger `trainAndRender()`.
3. `queryInput` input events run `classifier.predict(text)` and update posterior probability bars and per-token log-likelihood ratio chips.

## Key Features

- Deterministic tokenizer with lowercase normalization, punctuation stripping, configurable stop-word filtering, and 1-2 n-gram generation.
- Laplace-smoothed Multinomial Naive Bayes (`P(t|c) = (count(t,c) + alpha) / (total(c) + alpha * |V|)`).
- Log-sum-exp normalized posterior probabilities and per-token log-likelihood ratios.
- Top discriminative n-grams ranked per class by log-likelihood ratio.

## Technologies Used

- Vanilla ES Modules (JavaScript)
- HTML5 & CSS3 Custom Properties
- Node.js built-in test runner (`node:test`) for unit tests

## File Responsibilities

- `index.html`: Document structure, accessible labels, and script/style entry points.
- `style.css`: Dark/light theme tokens, layout grid, probability bars, and token chip styles.
- `naiveBayesEngine.js`: Core tokenization, Naive Bayes training/inference, and starter corpora.
- `script.js`: UI state management and safe DOM updates via `textContent`.
- `thumbnail.svg`: Vector preview card for the Cradle gallery.

## Design Decisions

- Pure deterministic JavaScript with zero external dependencies keeps execution fast, reproducible, and offline-ready.
- All DOM updates use `document.createElement` and `textContent` rather than `innerHTML` to prevent XSS from user-entered sentences.

## Dependencies

- Cradle shared theme script (`../../../scripts/theme.js`)
- Cradle shared `BackToHome` component (`../../../src/components/ui/BackToHome/BackToHome.js`)

## Future Improvements

- Support importing/exporting custom CSV/JSON corpora.
- Add k-fold cross-validation accuracy metrics on the active dataset.

## Known Limitations

- Starter corpora are small educational datasets designed for interactive exploration rather than production spam filtering.

## Development Notes

- Unit tests live in `tests/naive-bayes-text-lab.test.js`.
- Run `npm run generate` after adding or updating mini-project metadata.

## License & Attribution

Licensed under the repository's MIT License. Built for Cradle.

## References

- Cradle Mini-Project Contract (`docs/MINI_CONTRACT.md`)
- Issue `#1324`: Naive Bayes Spam & Sentiment Text Classifier

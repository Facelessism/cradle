# Naive Bayes Spam & Sentiment Text Classifier Lab — Architecture

## Goal

Provide an interactive, zero-dependency NLP workbench that trains a Laplace-smoothed Multinomial Naive Bayes classifier on labeled text snippets, surfaces top discriminative n-grams per class via log-likelihood ratios, and classifies custom sentences in real time.

## Folder Structure

```text
projects/aiml/naive-bayes-text-lab/
├── ARCHITECTURE.md       # Tokenization pipeline, Laplace smoothing, and log-sum-exp math
├── index.html            # Accessible HTML UI with theme toggle, Back to Home link, and corpus editor
├── naiveBayesEngine.js   # Pure deterministic tokenizer, stop-word filter, and Multinomial NB model
├── script.js             # Real-time inference controller, posterior bars, and feature table renderer
└── style.css             # Responsive light/dark theme styling using Cradle tokens
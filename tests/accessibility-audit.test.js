"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  discoverProjects,
  normalizeViolation,
  buildReport,
  writeReports,
  parseArgs,
} = require("../scripts/accessibility-audit");

test("discovers registered projects", () => {
  const projects = discoverProjects();

  assert.ok(projects.length > 0);
  assert.ok(projects.every(p => p.name && p.absPath));
});

test("normalizes axe violations", () => {
  const violation = normalizeViolation({
    id: "image-alt",
    impact: "critical",
    description: "Images must have alternative text",
    help: "Add alternative text",
    helpUrl: "https://example.com",
    tags: ["wcag2a"],
    nodes: [
      {
        target: ["img"],
        html: "<img src='test.png'>",
        failureSummary: "Missing alt attribute",
        impact: "critical",
      },
    ],
  });

  assert.equal(violation.id, "image-alt");
  assert.equal(violation.impact, "critical");
  assert.equal(violation.affectedElements.length, 1);
});

test("builds project-specific summary", () => {
  const report = buildReport([
    { name: "Project A", status: "passed", violations: [] },
    {
      name: "Project B",
      status: "failed",
      violations: [{ id: "color-contrast" }],
    },
    { name: "Project C", status: "error", violations: [] },
  ]);

  assert.equal(report.summary.total, 3);
  assert.equal(report.summary.passed, 1);
  assert.equal(report.summary.failed, 1);
  assert.equal(report.summary.errors, 1);
  assert.equal(report.summary.violations, 1);
});

test("writes aggregate and individual reports", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-a11y-"));

  try {
    const report = buildReport([
      {
        name: "2048 Game",
        category: "games",
        path: "projects/games/2048-game/",
        status: "passed",
        violations: [],
      },
    ]);

    const output = writeReports(report, directory);

    assert.ok(fs.existsSync(output));
    assert.ok(fs.existsSync(path.join(directory, "2048-game.json")));

    const saved = JSON.parse(fs.readFileSync(output, "utf8"));
    assert.equal(saved.projects.length, 1);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("supports individual project arguments", () => {
  const options = parseArgs([
    "--project",
    "2048 Game",
    "--base-url",
    "http://localhost:8080",
  ]);

  assert.equal(options.project, "2048 Game");
  assert.equal(options.baseUrl, "http://localhost:8080");
});

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  inspectProject,
  discoverRegisteredProjects,
  classifyProject
} = require("../scripts/runtime-health");

function createFixture(prefix, html) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));

  if (html !== null) {
    fs.writeFileSync(path.join(root, "index.html"), html);
  }

  return root;
}

test("discovers projects from the existing registry", () => {
  const projects = discoverRegisteredProjects();

  assert.ok(projects.length > 0);
  assert.ok(projects.some(project => project.name === "2048 Game"));
});

test("detects healthy project entry files and assets", () => {
  const root = createFixture(
    "cradle-healthy-",
    '<html><script src="app.js"></script></html>'
  );

  try {
    fs.writeFileSync(path.join(root, "app.js"), "console.log('ok');");

    const result = inspectProject({
      name: "Healthy Fixture",
      category: "test",
      relPath: "fixtures/healthy/",
      absPath: root
    });

    assert.equal(result.checks.entryFile, true);
    assert.equal(result.checks.localResources, true);
    assert.equal(result.status, "healthy");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("detects missing entry files", () => {
  const root = createFixture("cradle-broken-", null);

  try {
    const result = inspectProject({
      name: "Broken Fixture",
      category: "test",
      relPath: "fixtures/broken/",
      absPath: root
    });

    assert.equal(result.status, "unhealthy");
    assert.equal(result.checks.entryFile, false);
    assert.ok(result.errors.some(error => error.type === "missing-entry"));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("detects missing local resources", () => {
  const root = createFixture(
    "cradle-assets-",
    '<html><script src="missing.js"></script></html>'
  );

  try {
    const result = inspectProject({
      name: "Missing Asset Fixture",
      category: "test",
      relPath: "fixtures/assets/",
      absPath: root
    });

    assert.equal(result.status, "unhealthy");
    assert.ok(
      result.errors.some(error => error.type === "missing-resource")
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("classifies uncaught runtime exceptions as unhealthy", () => {
  const result = {
    status: "healthy",
    errors: [],
    runtime: {
      status: "completed",
      errors: [{ type: "uncaught-exception", message: "Test error" }],
      failedRequests: []
    }
  };

  assert.equal(classifyProject(result, true), "unhealthy");
});

test("does not classify console warnings as fatal errors", () => {
  const result = {
    status: "healthy",
    errors: [],
    runtime: {
      status: "completed",
      errors: [],
      warnings: [{ type: "console-error", message: "Browser warning" }],
      failedRequests: []
    }
  };

  assert.equal(classifyProject(result, true), "healthy");
});

test("classifies unavailable runtime checks as unknown", () => {
  const result = {
    status: "healthy",
    errors: [],
    runtime: {
      status: "unavailable",
      errors: [],
      failedRequests: []
    }
  };

  assert.equal(classifyProject(result, true), "unknown");
});

test("classifies failed local resource requests as unhealthy", () => {
  const result = {
    status: "healthy",
    errors: [],
    runtime: {
      status: "completed",
      errors: [],
      failedRequests: [
        { url: "http://127.0.0.1/missing.js", local: true }
      ]
    }
  };

  assert.equal(classifyProject(result, true), "unhealthy");
});

test("does not classify external request failures as fatal", () => {
  const result = {
    status: "healthy",
    errors: [],
    runtime: {
      status: "completed",
      errors: [],
      warnings: [{ type: "external-request-failed" }],
      failedRequests: [
        { url: "https://example.com/audio.mp3", local: false }
      ]
    }
  };

  assert.equal(classifyProject(result, true), "healthy");
});

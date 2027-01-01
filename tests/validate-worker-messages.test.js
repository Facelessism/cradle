const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  validateWorkerFileContent,
  validateHostFileContent,
  validateWorkerMessages,
} = require("../scripts/validate-worker-messages");

test("validateWorkerFileContent passes worker that validates message type", () => {
  const workerCode = `
    self.onmessage = event => {
      const { type, payload } = event.data || {};
      if (type === "RUN") {
        self.postMessage({ type: "DONE", result: payload });
      }
    };
  `;
  assert.deepEqual(validateWorkerFileContent(workerCode), []);
});

test("validateWorkerFileContent flags worker missing message type validation", () => {
  const workerCode = `
    self.addEventListener("message", event => {
      self.postMessage(event.data);
    });
  `;
  const issues = validateWorkerFileContent(workerCode);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].rule, "worker-missing-type-validation");
});

test("validateHostFileContent passes host with onerror and type validation", () => {
  const hostCode = `
    const worker = new Worker("worker.js");
    worker.onerror = err => console.error(err);
    worker.onmessage = e => {
      if (e.data?.type === "DONE") console.log(e.data);
    };
  `;
  assert.deepEqual(validateHostFileContent(hostCode), []);
});

test("validateHostFileContent flags host missing onerror and type validation", () => {
  const hostCode = `
    const worker = new Worker("worker.js");
    worker.onmessage = e => console.log(e.data);
  `;
  const issues = validateHostFileContent(hostCode);
  const rules = new Set(issues.map(i => i.rule));
  assert.ok(rules.has("host-missing-onerror"));
  assert.ok(rules.has("host-missing-type-validation"));
});

test("validateWorkerMessages scans directory tree for workers and hosts", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-worker-msg-"));
  const projDir = path.join(tmpRoot, "projects", "aiml", "demo");
  fs.mkdirSync(projDir, { recursive: true });

  fs.writeFileSync(
    path.join(projDir, "worker.js"),
    `self.onmessage = e => { if (e.data?.type === "PING") self.postMessage({ type: "PONG" }); };`
  );
  fs.writeFileSync(
    path.join(projDir, "script.js"),
    `const w = new Worker("worker.js"); w.addEventListener("error", () => {});`
  );

  const result = validateWorkerMessages({ rootDir: tmpRoot });
  assert.equal(result.workerCount, 1);
  assert.equal(result.hostCount, 1);
  assert.deepEqual(result.issues, []);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

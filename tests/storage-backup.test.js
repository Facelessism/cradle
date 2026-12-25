"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const backup = require("../src/utils/storage-backup.js");

class MockStorage {
  constructor(initial = {}) {
    this.data = new Map(Object.entries(initial));
  }

  get length() {
    return this.data.size;
  }

  key(index) {
    return Array.from(this.data.keys())[index] ?? null;
  }

  getItem(key) {
    return this.data.has(key) ? this.data.get(key) : null;
  }

  setItem(key, value) {
    this.data.set(String(key), String(value));
  }

  removeItem(key) {
    this.data.delete(String(key));
  }
}

function sampleBackup() {
  return backup.exportBackup(
    "snake-game",
    new MockStorage({
      cradle_snake_game_score: "100",
      cradle_snake_game_settings: '{"sound":true}',
      cradle_other_game_score: "999",
      cradle_snake_game_auth_token: "must-not-export",
    }),
    new Date("2026-12-10T10:00:00.000Z")
  );
}

test("exports versioned, timestamped project-specific backups", () => {
  const result = sampleBackup();

  assert.equal(result.format, backup.FORMAT);
  assert.equal(result.version, 1);
  assert.equal(result.projectId, "snake-game");
  assert.equal(result.storageType, "localStorage");
  assert.equal(result.createdAt, "2026-12-10T10:00:00.000Z");
  assert.equal(result.entries.length, 2);
  assert.equal(
    result.entries.some(entry => entry.key.includes("other_game")),
    false
  );
});

test("does not export credential-like keys", () => {
  const result = sampleBackup();
  assert.equal(
    result.entries.some(entry => entry.key.includes("auth_token")),
    false
  );
});

test("validates a supported backup", () => {
  assert.equal(backup.validateBackup(sampleBackup()).valid, true);
});

test("rejects malformed backup objects", () => {
  assert.equal(backup.validateBackup(null).valid, false);
  assert.equal(backup.validateBackup([]).valid, false);
  assert.equal(backup.validateBackup({}).valid, false);
});

test("rejects unsupported backup versions", () => {
  const data = sampleBackup();
  data.version = 99;
  assert.match(backup.validateBackup(data).error, /version/i);
});

test("rejects malformed JSON input", () => {
  assert.throws(() => backup.parseBackup("{broken"), /malformed JSON/i);
});

test("rejects entries belonging to another project", () => {
  const data = sampleBackup();
  data.entries[0].key = "cradle_other_game_score";
  assert.equal(backup.validateBackup(data).valid, false);
});

test("rejects duplicate keys", () => {
  const data = sampleBackup();
  data.entries.push({ ...data.entries[0] });
  assert.match(backup.validateBackup(data).error, /duplicate/i);
});

test("restores only the requested project's data", () => {
  const storage = new MockStorage({
    cradle_snake_game_old: "old",
    cradle_other_game_score: "999",
  });

  const result = backup.restoreBackup(sampleBackup(), {
    projectId: "snake-game",
    storage,
    confirm: () => true,
  });

  assert.equal(result.success, true);
  assert.equal(result.restored, 2);
  assert.equal(storage.getItem("cradle_snake_game_old"), null);
  assert.equal(storage.getItem("cradle_other_game_score"), "999");
  assert.equal(storage.getItem("cradle_snake_game_score"), "100");
});

test("requires explicit confirmation before restoring", () => {
  const storage = new MockStorage({
    cradle_snake_game_score: "old",
  });

  const result = backup.restoreBackup(sampleBackup(), {
    projectId: "snake-game",
    storage,
  });

  assert.equal(result.success, false);
  assert.equal(storage.getItem("cradle_snake_game_score"), "old");
});

test("does not restore when confirmation is declined", () => {
  const storage = new MockStorage({
    cradle_snake_game_score: "old",
  });

  const result = backup.restoreBackup(sampleBackup(), {
    projectId: "snake-game",
    storage,
    confirm: () => false,
  });

  assert.equal(result.cancelled, true);
  assert.equal(storage.getItem("cradle_snake_game_score"), "old");
});

test("prevents restoring another project's backup", () => {
  const storage = new MockStorage();

  const result = backup.restoreBackup(sampleBackup(), {
    projectId: "other-game",
    storage,
    confirm: () => true,
  });

  assert.equal(result.success, false);
  assert.equal(storage.length, 0);
});

test("requires a valid project ID", () => {
  assert.throws(
    () => backup.exportBackup("../other", new MockStorage()),
    /project ID/i
  );
});

test("rejects unsupported storage types", () => {
  const data = sampleBackup();
  data.storageType = "indexedDB";
  assert.equal(backup.validateBackup(data).valid, false);
});

test("round-trips exported backups through JSON parsing", () => {
  const original = sampleBackup();
  const parsed = backup.parseBackup(JSON.stringify(original));
  assert.deepEqual(parsed, original);
});

test("exports snake-game keys using CradleStorage identification", () => {
  const storage = new MockStorage({
    cradle_snake_high_score: "250",
    cradle_other_game_score: "999",
    cradle_user_id: "system-user",
  });

  const result = backup.exportBackup("snake-game", storage);

  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].key, "cradle_snake_high_score");
});

test("exports 2048 project keys using CradleStorage identification", () => {
  const storage = new MockStorage({
    cradle_2048_game_state_4: '{"score":100}',
    cradle_2048_best_score_4: "500",
    cradle_snake_high_score: "250",
  });

  const result = backup.exportBackup("2048-game", storage);

  assert.equal(result.entries.length, 2);
  assert.ok(
    result.entries.every(entry => entry.key.startsWith("cradle_2048_"))
  );
});

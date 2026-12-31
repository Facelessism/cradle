const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
  isKeyNamespaced,
  validateStorageKeysInSource,
  validateLocalStorageKeys,
} = require("../scripts/validate-localstorage-keys");

test("isKeyNamespaced accepts slug-prefixed, camelCase, snake_case, and shared theme keys", () => {
  assert.equal(isKeyNamespaced("snake-game:highScore", "snake-game"), true);
  assert.equal(isKeyNamespaced("snake_game_state", "snake-game"), true);
  assert.equal(isKeyNamespaced("snakeGameBest", "snake-game"), true);
  assert.equal(isKeyNamespaced("theme", "snake-game"), true);
  assert.equal(isKeyNamespaced("highScore", "snake-game"), false);
  assert.equal(isKeyNamespaced("settings", "snake-game"), false);
});

test("validateStorageKeysInSource flags unnamespaced localStorage and sessionStorage keys", () => {
  const code = `
    localStorage.setItem("snake-game-score", "10");
    localStorage.getItem("score");
    sessionStorage.setItem("sessionData", "abc");
    localStorage.removeItem("theme");
  `;
  const issues = validateStorageKeysInSource(code, "snake-game", "projects/games/snake-game/script.js");
  assert.equal(issues.length, 2);
  assert.equal(issues[0].key, "score");
  assert.equal(issues[1].key, "sessionData");
});

test("validateStorageKeysInSource ignores commented-out storage calls", () => {
  const code = `
    // localStorage.setItem("score", "10");
    /* sessionStorage.getItem("temp"); */
    localStorage.getItem("snake-game-state");
  `;
  const issues = validateStorageKeysInSource(code, "snake-game");
  assert.deepEqual(issues, []);
});

test("validateLocalStorageKeys scans mini-project directories", () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cradle-storage-keys-"));
  const projectsDir = path.join(tmpRoot, "projects");
  const goodDir = path.join(projectsDir, "games", "dice-roller");
  const badDir = path.join(projectsDir, "misc", "notes-app");

  fs.mkdirSync(goodDir, { recursive: true });
  fs.mkdirSync(badDir, { recursive: true });

  fs.writeFileSync(
    path.join(goodDir, "script.js"),
    `localStorage.setItem("dice-roller-history", "[]");`
  );
  fs.writeFileSync(
    path.join(badDir, "script.js"),
    `localStorage.setItem("notes", "[]");`
  );

  const result = validateLocalStorageKeys({ projectsDir, repoRoot: tmpRoot });
  assert.equal(result.checkedProjects, 2);
  assert.equal(result.checkedFiles, 2);
  assert.equal(result.issues.length, 1);
  assert.equal(result.issues[0].project, "notes-app");
  assert.equal(result.issues[0].key, "notes");

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

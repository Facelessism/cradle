const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { SHELL_CACHE, RUNTIME_CACHE } = require("../sw.js");

const source = readFileSync(require.resolve("../sw.js"), "utf8");
const gallery = "./src/utils/galleryUrlState.js";
const mini = "./projects/games/snake-game/index.html";
const absolute = path => new URL(path, "https://example.org/").href;

test("shell validation detects missing direct, transitive and worker scripts", () => {
  execFileSync(
    process.execPath,
    [
      "--experimental-vm-modules",
      "-e",
      `
        const assert = require("node:assert/strict");
        const { missingShellAssets } = require("./scripts/validate-shell.js");
        const { SHELL_ASSETS } = require("./sw.js");
        assert.deepEqual(missingShellAssets(SHELL_ASSETS), []);
        for (const file of [
          "./src/utils/galleryUrlState.js",
          "./src/utils/workerLogger.js",
          "./scripts/worker.js",
          "./src/components/ui/storage.js",
        ]) {
          const incomplete = SHELL_ASSETS.filter(asset => asset !== file);
          assert.deepEqual(missingShellAssets(incomplete), [file]);
        }
      `,
    ],
    { cwd: require("node:path").resolve(__dirname, "..") }
  );
});

function worker() {
  const handlers = {};
  const stores = new Map();
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async add(path) {
          store.set(absolute(path), new Response(path));
        },
        async put(request, response) {
          store.set(request.url, response);
        },
      };
    },
    async match(request, { cacheName } = {}) {
      const url = absolute(request.url || request);
      if (cacheName) return stores.get(cacheName)?.get(url);
      for (const store of stores.values()) {
        if (store.has(url)) return store.get(url);
      }
    },
  };
  const scope = {
    URL,
    caches,
    self: {
      addEventListener(type, handler) {
        handlers[type] = handler;
      },
    },
    fetch: async () => {
      throw new Error("offline");
    },
  };
  runInNewContext(source, scope);
  function dispatch(type, path = "./") {
    const tasks = [];
    let response;
    handlers[type]({
      request: new Request(absolute(path)),
      waitUntil: task => tasks.push(task),
      respondWith: promise => {
        response = promise;
      },
    });
    assert.ok(tasks.length, "event lifetime must be extended synchronously");
    return { response, done: Promise.all(tasks) };
  }
  return { dispatch, scope, stores };
}

test("first offline load uses the shell without a runtime cache", async () => {
  const { dispatch, stores } = worker();
  await dispatch("install").done;
  const paths = [
    "./index.html",
    "./script.js",
    gallery,
    "./data/projects.json",
  ];
  for (const path of paths) {
    const { response, done } = dispatch("fetch", path);
    assert.equal(await (await response).text(), path);
    await done;
  }
  assert.equal(stores.has(RUNTIME_CACHE), false);
});

test("a missing required module rejects installation", async () => {
  const { dispatch, scope } = worker();
  scope.caches.open = async () => ({
    async add(path) {
      if (path === gallery) throw new Error("missing module");
    },
  });
  await assert.rejects(dispatch("install").done, /missing module/);
});

test("a slow mini write outlives the response and supports offline reopening", async () => {
  const { dispatch, scope } = worker();
  const offline = scope.fetch;
  scope.fetch = async () => new Response("mini");
  const cache = await scope.caches.open(RUNTIME_CACHE);
  let release;
  const gate = new Promise(resolve => {
    release = resolve;
  });
  scope.caches.open = async () => ({
    async put(request, copy) {
      await gate;
      await cache.put(request, copy);
    },
  });
  const { response, done } = dispatch("fetch", mini);
  let finished = false;
  done.then(() => {
    finished = true;
  });
  assert.equal(await (await response).text(), "mini");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(finished, false);
  release();
  await done;
  scope.fetch = offline;
  const reopened = dispatch("fetch", mini);
  assert.equal(await (await reopened.response).text(), "mini");
  await reopened.done;
});

for (const failure of ["open", "put"]) {
  test(
    "runtime " + failure + " failure preserves network and shell responses",
    async () => {
      const { dispatch, scope, stores } = worker();
      const open = scope.caches.open;
      scope.fetch = async () => new Response("fresh");
      scope.caches.open = async name => {
        if (name === SHELL_CACHE) return open(name);
        if (failure === "open") throw new Error("storage unavailable");
        return {
          async put() {
            throw new Error("quota exceeded");
          },
        };
      };
      const { response, done } = dispatch("fetch", gallery);
      assert.equal(await (await response).text(), "fresh");
      await done;
      const saved = stores.get(SHELL_CACHE).get(absolute(gallery));
      assert.equal(await saved.text(), "fresh");
    }
  );
}

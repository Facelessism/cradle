import test from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import {
  STORE_NAME,
  PROJECTS_KEY,
  fetchAndCacheProjects,
  getCachedProjects,
  loadProjects,
  openDB,
  setCachedProjects,
} from "../src/utils/cradleDb.js";

const chess = {
  title: "Chess",
  category: "games",
  path: "projects/games/chess/",
};
const math = { title: "Sum", category: "math", path: "projects/math/sum/" };
const mixed = [
  null,
  { title: "Incomplete" },
  { ...chess, category: "GAMES", path: "./projects/games/chess" },
];
const response = data => async () => ({ ok: true, json: async () => data });

async function setup(t) {
  const indexedDBInstance = new IDBFactory();
  const db = await openDB({ indexedDBInstance });
  t.after(() => db.close());
  return { db, options: { indexedDBInstance, keepOpen: false } };
}

async function seedRaw(db, data) {
  const tx = db.transaction(STORE_NAME, "readwrite");
  tx.objectStore(STORE_NAME).put({ id: PROJECTS_KEY, data });
  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}

test("mixed cache renders before refresh and invalid records never persist", async t => {
  const { db, options } = await setup(t);
  await seedRaw(db, mixed);
  const events = [];
  const result = await loadProjects({
    ...options,
    onCached: projects => events.push(projects),
    fetchFn: async () => {
      events.push("fetch");
      return response([null, math])();
    },
  });
  assert.deepEqual(events, [[chess], "fetch"]);
  assert.deepEqual(result.projects, [math]);
  assert.deepEqual(await getCachedProjects(db), [math]);
});

test("invalid snapshots and network failure leave a usable cache intact", async t => {
  const { db, options } = await setup(t);
  await setCachedProjects(db, [math], { broadcast: false });
  for (const fetchFn of [
    response([]),
    response([null, { title: "No path" }]),
    response({}),
    async () => {
      throw new Error("offline");
    },
  ]) {
    const result = await loadProjects({ ...options, fetchFn, onCached() {} });
    assert.ok(result.refreshError);
    assert.deepEqual(result.projects, [math]);
    assert.deepEqual(await getCachedProjects(db), [math]);
  }
});

test("corrupted storage is a miss and fresh records are normalized", async t => {
  const { db, options } = await setup(t);
  for (const data of ["broken json", [null], [{ id: "local-only" }]]) {
    await seedRaw(db, data);
    const result = await loadProjects({ ...options, fetchFn: response(mixed) });
    assert.equal(result.fromCache, false);
    assert.deepEqual(await getCachedProjects(db), [chess]);
  }
});

test("an aborted transaction preserves fresh results without broadcasting", async t => {
  const { db } = await setup(t);
  await setCachedProjects(db, [math], { broadcast: false });
  const transaction = db.transaction.bind(db);
  const messages = [];
  db.transaction = (...args) => {
    const tx = transaction(...args);
    if (args[1] === "readwrite") queueMicrotask(() => tx.abort());
    return tx;
  };
  const fresh = await fetchAndCacheProjects(db, {
    fetchFn: response(mixed),
    broadcast: true,
    syncChannel: { broadcast: event => messages.push(event) },
  });
  assert.deepEqual(fresh, [chess]);
  assert.deepEqual(messages, []);
  assert.deepEqual(await getCachedProjects(db), [math]);
});

test("sync validates inline updates and ignores unrelated stores and keys", async () => {
  const update = { type: "update", data: mixed };
  const receive = syncEvent => loadProjects({ syncEvent });
  assert.deepEqual((await receive(update)).projects, [chess]);
  await assert.rejects(receive({ ...update, data: [null] }), /no usable/);
  assert.equal(await receive({ ...update, key: "other" }), null);
  assert.equal(await receive({ ...update, storeName: "other" }), null);
  assert.equal(await receive({ type: "unknown" }), null);
});

test("sync invalidation reads committed storage and refetches on a miss", async t => {
  const { db, options } = await setup(t);
  await setCachedProjects(db, mixed, { broadcast: false });
  const request = {
    ...options,
    syncEvent: { type: "invalidate" },
    fetchFn: response([math]),
  };
  assert.deepEqual((await loadProjects(request)).projects, [chess]);
  await seedRaw(db, null);
  assert.deepEqual((await loadProjects(request)).projects, [math]);
});

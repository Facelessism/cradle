import test from "node:test";
import { loadProjects } from "../src/utils/cradleDb.js";
import { IDBFactory } from "fake-indexeddb";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as urlState from "../src/utils/galleryUrlState.js";
import * as categories from "../src/components/ui/utils/categoryFilter.js";
import * as sanitizer from "../src/utils/projectSanitizer.js";
import { filterProjects } from "../src/utils/projectSearch.js";

const source = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const chess = {
  title: "Chess",
  category: "games",
  path: "projects/games/chess/",
};
const math = { title: "Sum", category: "math", path: "projects/math/sum/" };

function element() {
  return {
    children: [],
    value: "",
    set innerHTML(html) {
      this.html = html;
      this.children = [];
    },
    appendChild(child) {
      this.children.push(child);
    },
    setAttribute(key, value) {
      this[key] = value;
    },
    querySelectorAll: () => [],
    removeAttribute() {},
    addEventListener() {},
    focus() {},
  };
}

async function gallery(cached, search = "?category=games&q=Chess") {
  const nodes = Object.fromEntries(
    [
      "search",
      "projects-grid",
      "categories",
      "project-count",
      "load-status",
    ].map(id => [id, element()])
  );
  const document = {
    getElementById: id => nodes[id],
    querySelector: () => null,
    addEventListener() {},
  };
  let finish;
  let started;
  const fetching = new Promise(resolve => {
    started = resolve;
  });
  let popstate;
  const window = {
    location: new URL("https://example.org/" + search),
    history: {
      replaceState(_, __, url) {
        window.location = new URL(url, window.location);
      },
    },
    addEventListener(event, callback) {
      if (event === "popstate") popstate = callback;
    },
    clearTimeout() {},
    setTimeout: callback => callback(),
  };
  // Run the gallery controller with a deferred fetch and synchronous URL timers.
  const indexedDBInstance = new IDBFactory();
  if (cached.length) {
    const seed = await loadProjects({
      indexedDBInstance,
      keepOpen: false,
      fetchFn: async () => ({ ok: true, json: async () => cached }),
    });
    assert.equal(seed.fromCache, false);
  }
  const context = {
    ...urlState,
    ...categories,
    ...sanitizer,
    filterProjects,
    document,
    window,
    CradleButton: { create: props => Object.assign(element(), props) },
    CradleCard: { create: props => Object.assign(element(), props) },
    getThumbnailUrl: () => "",
    loadProjects: options =>
      loadProjects({
        ...options,
        indexedDBInstance,
        fetchFn: async () => ({
          ok: true,
          json: () =>
            new Promise(resolve => {
              finish = resolve;
              started();
            }),
        }),
      }),
  };
  const controller = source.replace(/^import [^;]+;/gm, "");
  const loaded = runInNewContext(
    controller + "\nrestoreFiltersFromUrl(); refreshGallery();",
    context
  );
  await Promise.race([fetching, loaded]);
  assert.equal(typeof finish, "function");
  return {
    nodes,
    document,
    window,
    popstate,
    async refresh(data) {
      finish(data);
      await loaded;
      await new Promise(resolve => setImmediate(resolve));
    },
  };
}

test("a category absent from cache survives refresh and updates both counts", async () => {
  const { nodes, window, document, refresh } = await gallery([math]);
  assert.equal(window.location.searchParams.get("category"), "games");
  assert.equal(nodes["project-count"].textContent, "0 projects");
  await refresh([math, chess]);
  assert.equal(nodes["load-status"].textContent, "2 projects loaded.");
  assert.equal(nodes["project-count"].textContent, "1 project");
  assert.equal(nodes["projects-grid"].children[0].title, "Chess");
  assert.equal(nodes.search.value, "Chess");
  assert.equal(document.title, 'Search: "Chess" in Games | Cradle');
  assert.equal(window.location.searchParams.get("category"), "games");
});

test("an invalid category is cleared only after refresh", async () => {
  const { window, document, refresh } = await gallery([math]);
  assert.equal(window.location.searchParams.get("category"), "games");
  await refresh([math]);
  assert.equal(window.location.search, "?q=Chess");
  assert.equal(document.title, 'Search: "Chess" | Cradle');
});

test("navigation and subsequent user edits take precedence over startup filters", async () => {
  const { nodes, window, popstate, refresh } = await gallery([math], "");
  window.location.search = "?category=games";
  popstate();
  assert.equal(window.location.search, "?category=games");
  nodes.search.value = "Sum";
  nodes.categories.children
    .find(button => button.children === "MATH")
    .onClick();
  await refresh([math, chess]);
  assert.equal(window.location.searchParams.get("category"), "math");
  assert.equal(window.location.searchParams.get("q"), "Sum");
  assert.equal(nodes["projects-grid"].children[0].title, "Sum");
});

test("offline fallback keeps cached cards accessible and announces failure", async () => {
  const { nodes, refresh } = await gallery([math], "?category=games");
  await refresh(Promise.reject(new Error("offline")));
  assert.match(nodes["load-status"].textContent, /cached results/);
  assert.equal(nodes["projects-grid"].children[0].title, "Sum");
});

test("a failed cold start reports an error instead of a cached result", async () => {
  const { nodes, refresh } = await gallery([]);
  await refresh(Promise.reject(new Error("offline")));
  assert.equal(nodes["load-status"].textContent, "Failed to load projects.");
});

test("combined filters survive navigation and category removal", async () => {
  const { nodes, window, popstate, refresh } = await gallery([], "?ref=share");
  await refresh([{ ...chess, tags: ["logic"] }, math]);
  const select = label =>
    nodes.categories.children
      .find(button => button.children === label)
      .onClick();
  select("GAMES");
  select("MATH");
  assert.deepEqual(window.location.searchParams.getAll("category"), [
    "games",
    "math",
  ]);
  window.location.search = "?ref=share&category=math&category=games&tag=logic";
  popstate();
  assert.equal(nodes["project-count"].textContent, "1 project");
  assert.equal(nodes["projects-grid"].children[0].title, "Chess");
  select("GAMES");
  assert.equal(nodes["project-count"].textContent, "0 projects");
  assert.equal(window.location.searchParams.get("tag"), "logic");
});

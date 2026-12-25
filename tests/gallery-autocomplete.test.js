import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import * as categories from "../src/components/ui/utils/categoryFilter.js";
import * as urlState from "../src/utils/galleryUrlState.js";
import * as sanitizer from "../src/utils/projectSanitizer.js";
import { filterProjects } from "../src/utils/projectSearch.js";

const source = readFileSync(new URL("../script.js", import.meta.url), "utf8");
const projects = [
  { title: "Big Snake", category: "games", path: "projects/games/big/" },
  { title: "Snake", category: "games", path: "projects/games/snake/" },
  { title: "Snake Plot", category: "math", path: "projects/math/plot/" },
];

function element() {
  const listeners = {};
  return {
    hidden: true,
    children: [],
    value: "",
    classList: { toggle() {}, remove() {} },
    addEventListener(type, fn) {
      (listeners[type] ??= []).push(fn);
    },
    fire(type, key) {
      for (const fn of listeners[type] || []) {
        fn({ key, preventDefault() {}, stopPropagation() {} });
      }
    },
    setAttribute(name, value) {
      this[name] = value;
    },
    removeAttribute(name) {
      delete this[name];
    },
    set innerHTML(_) {
      this.children = [];
    },
    appendChild(child) {
      this.children.push(child);
    },
    append(...children) {
      this.children.push(...children);
    },
    querySelectorAll() {
      return this.children;
    },
    focus() {},
  };
}

function setup(category = "all") {
  const input = element();
  const list = element();
  const grid = element();
  const nodes = {
    search: input,
    "search-suggestions": list,
    "projects-grid": grid,
    categories: element(),
    "project-count": element(),
  };
  const context = {
    ...categories,
    ...urlState,
    ...sanitizer,
    filterProjects,
    projects,
    category,
    window: { setTimeout() {}, clearTimeout() {}, addEventListener() {} },
    document: {
      getElementById: id => nodes[id],
      querySelector: () => null,
      addEventListener() {},
      createElement: element,
    },
    CradleButton: { create: element },
    CradleCard: { create: element },
    getThumbnailUrl: () => "",
  };
  // Keep browser events and gallery logic, substituting only the host APIs.
  const controller = source.replace(/^import [^;]+;/gm, "");
  const refresh = runInNewContext(
    controller +
      "\nallProjects = projects; selectedCategories = category === 'all' ? [] : [category]; applyFilters;",
    context
  );
  return {
    input,
    list,
    grid,
    refresh,
    key: key => input.fire("keydown", key),
    type(value) {
      input.value = value;
      input.fire("input");
    },
  };
}

test("suggestions follow ranked and fuzzy results within the selected category", () => {
  for (const category of ["all", "games", "math"]) {
    const { list, type } = setup(category);
    for (const query of ["snake", "snakk"]) {
      type(query);
      const expected = filterProjects(projects, category, query);
      assert.ok(expected.length);
      assert.deepEqual(
        list.children.map(option => option.children[0].textContent),
        expected.map(project => project.title)
      );
    }
  }
});

test("arrows wrap and delayed result rendering preserves the active option", () => {
  const { input, list, key, type, refresh } = setup("games");
  type("snake");
  key("ArrowUp");
  assert.equal(list.children[1]["aria-selected"], "true");
  key("ArrowDown");
  refresh();
  assert.equal(input["aria-controls"], "search-suggestions");
  assert.equal(input["aria-expanded"], "true");
  assert.equal(input["aria-activedescendant"], list.children[0].id);
  assert.equal(list.children[0]["aria-selected"], "true");
  assert.equal(list.children[1]["aria-selected"], "false");
  key("Enter");
  assert.equal(input.value, "Snake");
  assert.equal(list.hidden, true);
  assert.equal(input["aria-expanded"], "false");
  assert.equal(input["aria-activedescendant"], undefined);
});

test("Escape retains the query and restores card navigation and activation", () => {
  const { input, grid, key, type, refresh } = setup();
  type("snake");
  refresh();
  key("ArrowDown");
  key("Escape");
  assert.equal(input.value, "snake");
  assert.equal(input["aria-controls"], "projects-grid");
  assert.equal(input["aria-expanded"], "false");
  key("ArrowDown");
  assert.equal(input["aria-activedescendant"], grid.children[0].id);
  let opened = false;
  grid.children[0].querySelector = () => ({
    click() {
      opened = true;
    },
  });
  key("Enter");
  assert.equal(opened, true);
});

test("new input clears selection and empty or unmatched input closes the list", () => {
  const { input, list, key, type } = setup();
  type("snake");
  key("ArrowDown");
  type("snakk");
  assert.equal(input["aria-activedescendant"], undefined);
  assert.equal(list.children[0]["aria-selected"], "false");
  for (const query of ["zzzzzzzz", ""]) {
    type(query);
    assert.equal(list.hidden, true);
    assert.equal(input["aria-expanded"], "false");
    assert.equal(list.children.length, 0);
  }
});

test("mouse selection applies the clicked project", () => {
  const { input, list, type } = setup();
  type("snakk");
  const option = list.children[0];
  const title = option.children[0].textContent;
  option.fire("mousedown");
  option.fire("click");
  assert.equal(input.value, title);
  assert.equal(list.hidden, true);
});

test("Enter on a category limits subsequent matches to that category", () => {
  const { list, type, key } = setup();
  type("gam");
  assert.equal(list.children[0].children[1].textContent, "Category");
  key("ArrowDown");
  key("Enter");
  type("snake");
  assert.deepEqual(
    list.children.map(option => option.children[0].textContent),
    ["Snake", "Big Snake"]
  );
});

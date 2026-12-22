import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { filterProjects } from "../src/utils/projectSearch.js";

const scriptContent = fs.readFileSync("script.js", "utf8");

const filterBlockMatch = scriptContent.match(
  /function applyFilters\([^)]*\)[\s\S]*?function clearFilters\(\)[\s\S]*?\n\}/
);

assert.ok(
  filterBlockMatch,
  "Must find applyFilters/updateClearButtonVisibility/clearFilters block in script.js"
);

function createClearFiltersHarness({ withSearchInput = true } = {}) {
  let clearedTimeoutId = null;
  let activeCardCleared = 0;
  let categoriesRendered = 0;
  let suggestionsHidden = 0;
  let clearSearchUpdated = 0;
  let urlSyncCalls = 0;
  let pageTitleCalls = 0;
  let focusCalls = 0;
  let renderedProjects = null;

  const allProjects = [
    { id: "snake", title: "Snake Game", category: "games" },
    { id: "regex", title: "Regex Visualizer", category: "dev-tools" },
  ];

  const searchInput = withSearchInput
    ? {
        value: "snake",
        focus() {
          focusCalls += 1;
        },
      }
    : null;

  const clearFiltersBtn = { hidden: false };

  const context = {
    renderFilterChips() {},
    window: {
      clearTimeout(id) {
        clearedTimeoutId = id;
      },
    },
    searchInput,
    clearFiltersBtn,
    filterDebounceTimer: 42,
    allProjects,
    selectedCategories: ["games", "math"],
    selectedTags: ["logic"],
    filterWorker: null,
    filterProjects,
    sortProjectList: projects => projects,
    renderProjects(projects) {
      renderedProjects = projects;
    },
    updateUrlFilterState() {
      urlSyncCalls += 1;
    },
    updatePageTitle() {
      pageTitleCalls += 1;
    },
    clearActiveCard() {
      activeCardCleared += 1;
    },
    renderCategories() {
      categoriesRendered += 1;
    },
    hideSearchSuggestions() {
      suggestionsHidden += 1;
    },
    updateClearSearchButton() {
      clearSearchUpdated += 1;
    },
  };

  vm.createContext(context);
  const commitBlock = scriptContent.match(
    /function commitFilters\(\)[\s\S]*?\n\}/
  );
  assert.ok(commitBlock);
  vm.runInContext(commitBlock[0] + "\n" + filterBlockMatch[0], context);

  return {
    context,
    getState: () => ({
      clearedTimeoutId,
      activeCardCleared,
      categoriesRendered,
      suggestionsHidden,
      clearSearchUpdated,
      urlSyncCalls,
      pageTitleCalls,
      focusCalls,
      renderedProjects,
    }),
  };
}

test("clearFilters resets search input, categories, tags, and gallery controls", () => {
  const { context, getState } = createClearFiltersHarness();

  context.clearFilters();

  const state = getState();
  assert.equal(context.searchInput.value, "");
  assert.equal(context.selectedCategories.length, 0);
  assert.equal(context.selectedTags.length, 0);
  assert.equal(context.clearFiltersBtn.hidden, true);
  assert.equal(state.clearedTimeoutId, 42);
  assert.equal(state.activeCardCleared, 1);
  assert.equal(state.categoriesRendered, 1);
  assert.equal(state.suggestionsHidden, 1);
  assert.equal(state.clearSearchUpdated, 1);
  assert.equal(state.urlSyncCalls, 1);
  assert.equal(state.pageTitleCalls, 1);
  assert.equal(state.focusCalls, 1);
  assert.equal(state.renderedProjects.length, 2);
});

test("clearFilters handles missing searchInput gracefully", () => {
  const { context, getState } = createClearFiltersHarness({
    withSearchInput: false,
  });

  assert.doesNotThrow(() => context.clearFilters());

  const state = getState();
  assert.equal(context.selectedCategories.length, 0);
  assert.equal(context.selectedTags.length, 0);
  assert.equal(context.clearFiltersBtn.hidden, true);
  assert.equal(state.renderedProjects.length, 2);
});

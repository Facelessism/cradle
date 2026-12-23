/**
 * Utilities for synchronizing gallery filter state with URL parameters and document title.
 */

export const SEARCH_QUERY_PARAM = "q";
export const CATEGORY_QUERY_PARAM = "category";
export const TAG_QUERY_PARAM = "tag";

function filterValues(values) {
  return [
    ...new Set(
      values
        .filter(value => typeof value === "string")
        .map(value => value.trim().toLowerCase())
        .filter(value => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value))
    ),
  ];
}

export const DEFAULT_PAGE_TITLE = "Cradle";

const KNOWN_CATEGORY_TITLES = {
  aiml: "AI / ML",
  "dev-tools": "Dev Tools",
  "file-tools": "File Tools",
  math: "Math",
  games: "Games",
  instruments: "Instruments",
  editor: "Editor",
  misc: "Misc",
  productivity: "Productivity",
};

/**
 * Formats a category slug into a user-friendly display title.
 * @param {string} category - Category slug (e.g. "dev-tools", "games")
 * @returns {string} - Formatted title (e.g. "Dev Tools", "Games")
 */
export function formatCategoryTitle(category) {
  if (!category || typeof category !== "string") return "";
  const lower = category.toLowerCase().trim();
  if (KNOWN_CATEGORY_TITLES[lower]) {
    return KNOWN_CATEGORY_TITLES[lower];
  }
  return lower
    .split(/[-_]/)
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/**
 * Computes the page title based on the active search query and selected category.
 * @param {Object} options
 * @param {string} [options.query=""] - Active search query
 * @param {string} [options.selectedCategory="all"] - Selected category slug
 * @param {string} [options.baseTitle=DEFAULT_PAGE_TITLE] - Base site title
 * @returns {string} - Document title to set
 */
export function computePageTitle({
  query = "",
  selectedCategory = "all",
  category = "",
  categories,
  tags = [],
  baseTitle = DEFAULT_PAGE_TITLE,
} = {}) {
  const trimmedQuery = typeof query === "string" ? query.trim() : "";
  const hasQuery = trimmedQuery.length > 0;
  const rawCat =
    (category && category !== "all" ? category : selectedCategory) || "all";
  const labels = filterValues(categories ?? [rawCat])
    .filter(value => value !== "all")
    .map(formatCategoryTitle);
  labels.push(...filterValues(tags).map(tag => "#" + tag));
  const categoryLabel = labels.join(", ");
  const hasCategory = labels.length > 0;

  if (hasQuery && hasCategory) {
    return `Search: "${trimmedQuery}" in ${categoryLabel} | ${baseTitle}`;
  }
  if (hasQuery) {
    return `Search: "${trimmedQuery}" | ${baseTitle}`;
  }
  if (hasCategory) {
    return `${categoryLabel} | ${baseTitle}`;
  }
  return baseTitle;
}

/**
 * Parses filter state (search query and category) from a URL search string.
 * @param {string} searchString - e.g. "?q=chess&category=games"
 * @returns {{ query: string, category: string, categories?: string[], tags?: string[] }}
 */
export function parseFilterStateFromUrl(searchString = "") {
  try {
    const params = new URLSearchParams(searchString);
    const rawQuery = params.get(SEARCH_QUERY_PARAM);
    const categories = filterValues(params.getAll(CATEGORY_QUERY_PARAM)).filter(
      value => value !== "all"
    );
    const tags = filterValues(params.getAll(TAG_QUERY_PARAM));
    const state = {
      query: rawQuery?.trim() || "",
      category: categories[0] || "all",
    };
    if (categories.length > 1) state.categories = categories;
    if (tags.length) state.tags = tags;
    return state;
  } catch {
    return { query: "", category: "all" };
  }
}

/**
 * Constructs the target URL preserving existing path, hash, and non-filter search params.
 * @param {string} pathname - window.location.pathname
 * @param {string} searchString - window.location.search
 * @param {string} hash - window.location.hash
 * @param {Object} filterState - { query, selectedCategory }
 * @returns {string} - Full next URL
 */
export function buildFilterUrl(
  pathname = "/",
  searchString = "",
  hash = "",
  {
    query = "",
    selectedCategory = "all",
    category = "",
    categories,
    tags = [],
  } = {}
) {
  try {
    const params = new URLSearchParams(searchString);
    const trimmedQuery = typeof query === "string" ? query.trim() : "";

    if (trimmedQuery) {
      params.set(SEARCH_QUERY_PARAM, trimmedQuery);
    } else {
      params.delete(SEARCH_QUERY_PARAM);
    }

    const legacy = category && category !== "all" ? category : selectedCategory;
    function setValues(key, values) {
      if (!values.length) return params.delete(key);
      params.set(key, values[0]);
      for (const value of values.slice(1)) params.append(key, value);
    }
    setValues(
      CATEGORY_QUERY_PARAM,
      filterValues(categories ?? [legacy]).filter(value => value !== "all")
    );
    setValues(TAG_QUERY_PARAM, filterValues(tags));

    const qs = params.toString();
    return `${pathname}${qs ? `?${qs}` : ""}${hash || ""}`;
  } catch {
    return pathname;
  }
}

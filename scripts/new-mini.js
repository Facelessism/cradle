#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, "..");

export const VALID_CATEGORIES = new Set([
    "aiml",
    "dev-tools",
    "editor",
    "file-tools",
    "games",
    "instruments",
    "math",
    "misc",
    "productivity",
]);

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Converts a kebab-case slug into a human-readable Title Case name.
 * @param {string} slug
 * @returns {string}
 */
export function slugToTitle(slug) {
    const acronyms = new Map([
        ["ai", "AI"],
        ["api", "API"],
        ["ascii", "ASCII"],
        ["cpu", "CPU"],
        ["css", "CSS"],
        ["csv", "CSV"],
        ["html", "HTML"],
        ["json", "JSON"],
        ["qr", "QR"],
        ["svg", "SVG"],
        ["ui", "UI"],
        ["url", "URL"],
    ]);

    return slug
        .split("-")
        .map((word) => acronyms.get(word) || word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

/**
 * Parses CLI arguments supporting both positional (`<category> <name>`)
 * and named flags (`--category <category> --name <name> [--title "..."] [--description "..."]`).
 * @param {string[]} argv
 * @returns {{ category: string, name: string, title?: string, description?: string }}
 */
export function parseCliArgs(argv) {
    const positional = [];
    let category = "";
    let name = "";
    let title;
    let description;

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--category" || arg === "-c") {
            category = argv[i + 1] || "";
            i += 1;
        } else if (arg.startsWith("--category=")) {
            category = arg.slice("--category=".length);
        } else if (arg === "--name" || arg === "-n") {
            name = argv[i + 1] || "";
            i += 1;
        } else if (arg.startsWith("--name=")) {
            name = arg.slice("--name=".length);
        } else if (arg === "--title" || arg === "-t") {
            title = argv[i + 1] || "";
            i += 1;
        } else if (arg.startsWith("--title=")) {
            title = arg.slice("--title=".length);
        } else if (arg === "--description" || arg === "-d") {
            description = argv[i + 1] || "";
            i += 1;
        } else if (arg.startsWith("--description=")) {
            description = arg.slice("--description=".length);
        } else if (!arg.startsWith("-")) {
            positional.push(arg);
        }
    }

    if (!category && positional.length >= 1) {
        category = positional[0];
    }
    if (!name && positional.length >= 2) {
        name = positional[1];
    }

    return {
        category: category.trim().toLowerCase(),
        name: name.trim(),
        title: title ? title.trim() : undefined,
        description: description ? description.trim() : undefined,
    };
}

/**
 * Validates category and slug format.
 * @param {string} category
 * @param {string} name
 */
export function validateInputs(category, name) {
    if (!category || !name) {
        throw new Error(
            "Usage: npm run new-mini -- <category> <name> (or --category <category> --name <name>)"
        );
    }

    if (!VALID_CATEGORIES.has(category)) {
        throw new Error(
            `Invalid category "${category}". Allowed categories: ${[...VALID_CATEGORIES].join(", ")}`
        );
    }

    if (!SLUG_REGEX.test(name) || name.length > 64) {
        throw new Error(
            `Invalid slug "${name}". Use lowercase alphanumeric words separated by single hyphens (e.g., "json-formatter").`
        );
    }
}

function buildIndexHtml(displayTitle, description) {
    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${description}" />
    <title>${displayTitle} — Cradle</title>
    <link rel="stylesheet" href="style.css" />
  </head>
  <body>
    <header class="mini-header">
      <nav aria-label="Breadcrumb">
        <a href="../../../index.html" class="back-home-link" aria-label="Back to Home">
          ← Back to Home
        </a>
      </nav>
      <button
        type="button"
        id="theme-toggle"
        class="theme-toggle"
        aria-label="Toggle color theme"
        title="Toggle light or dark theme"
      >
        Toggle Theme
      </button>
    </header>

    <main class="mini-container">
      <section class="mini-intro">
        <h1>${displayTitle}</h1>
        <p>${description}</p>
      </section>

      <section id="app" class="mini-workspace" aria-live="polite">
        <p class="placeholder-note">Ready to build ${displayTitle}.</p>
      </section>
    </main>

    <script type="module" src="../../../scripts/theme.js"></script>
    <script type="module" src="script.js"></script>
  </body>
</html>
`;
}

function buildStyleCss() {
    return `:root {
  --bg-surface: #05070d;
  --bg-elevated: #0f1629;
  --border-color: rgba(148, 163, 184, 0.22);
  --text-primary: #f8fafc;
  --text-secondary: #94a3b8;
  --accent-color: #38bdf8;
}

:root[data-theme="light"] {
  --bg-surface: #f5f7fb;
  --bg-elevated: #ffffff;
  --border-color: rgba(15, 23, 42, 0.14);
  --text-primary: #0f172a;
  --text-secondary: #475569;
  --accent-color: #0284c7;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
    sans-serif;
  background-color: var(--bg-surface);
  color: var(--text-primary);
  line-height: 1.5;
}

.mini-header {
  max-width: 960px;
  margin: 0 auto;
  padding: 1.25rem 1.25rem 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.back-home-link {
  color: var(--accent-color);
  text-decoration: none;
  font-weight: 600;
  font-size: 0.95rem;
}

.back-home-link:hover,
.back-home-link:focus-visible {
  text-decoration: underline;
}

.theme-toggle {
  padding: 0.45rem 0.85rem;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-elevated);
  color: var(--text-primary);
  font: inherit;
  font-size: 0.875rem;
  cursor: pointer;
}

.theme-toggle:hover,
.theme-toggle:focus-visible {
  border-color: var(--accent-color);
}

.mini-container {
  max-width: 960px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 3rem;
}

.mini-intro h1 {
  margin: 0 0 0.4rem;
  font-size: 1.75rem;
}

.mini-intro p {
  margin: 0 0 1.5rem;
  color: var(--text-secondary);
}

.mini-workspace {
  background: var(--bg-elevated);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 1.25rem;
}
`;
}

function buildScriptJs(slug, displayTitle) {
    return `const STORAGE_KEY = "cradle:${slug}:state";

function init() {
  const app = document.getElementById("app");
  if (!app) return;
  app.dataset.initialized = "true";
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

export { STORAGE_KEY, init };
`;
}

function buildArchitectureMd(rootDir, category, slug, displayTitle, description) {
    const templatePath = path.join(rootDir, "ARCHITECTURE_TEMPLATE.md");
    if (fs.existsSync(templatePath)) {
        const template = fs.readFileSync(templatePath, "utf8");
        return template
            .replace(/\[Project Name\]/gi, displayTitle)
            .replace(/<project-name>/gi, slug)
            .replace(/<category>/gi, category)
            .replace(/\[Brief description.*?\]/gi, description);
    }

    return `# ${displayTitle} — Architecture

## Overview

${description}

## Location

\`projects/${category}/${slug}/\`

## Files

- \`index.html\` — Semantic HTML entrypoint with shared theme toggle and Back to Home navigation
- \`style.css\` — Responsive CSS custom properties supporting light and dark themes
- \`script.js\` — Core ES6 module logic scoped under \`cradle:${slug}:*\` storage namespace
`;
}

/**
 * Registers the new mini in data/projects.json in alphabetical order by name.
 * Rejects duplicates by slug, path, or title.
 */
function registerProjectEntry(rootDir, entry) {
    const projectsJsonPath = path.join(rootDir, "data", "projects.json");
    let data = { projects: [] };
    let isTopLevelArray = false;

    if (fs.existsSync(projectsJsonPath)) {
        const parsed = JSON.parse(fs.readFileSync(projectsJsonPath, "utf8"));
        if (Array.isArray(parsed)) {
            isTopLevelArray = true;
            data = { projects: parsed };
        } else if (parsed && Array.isArray(parsed.projects)) {
            data = parsed;
        } else {
            throw new Error("Unsupported structure in data/projects.json");
        }
    } else {
        fs.mkdirSync(path.dirname(projectsJsonPath), { recursive: true });
    }

    const duplicate = data.projects.find(
        (item) =>
            item.slug === entry.slug ||
            item.id === entry.slug ||
            item.path === entry.path ||
            item.link === entry.path ||
            (typeof item.name === "string" &&
                item.name.toLowerCase() === entry.name.toLowerCase())
    );

    if (duplicate) {
        throw new Error(
            `Project "${entry.slug}" already exists in data/projects.json (${duplicate.name || duplicate.slug}).`
        );
    }

    data.projects.push(entry);
    data.projects.sort((a, b) =>
        String(a.name || a.slug).localeCompare(String(b.name || b.slug))
    );

    const output = isTopLevelArray ? data.projects : data;
    fs.writeFileSync(projectsJsonPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");
}

/**
 * Scaffolds a new mini project directory and registers its metadata.
 * @param {{ category: string, name: string, title?: string, description?: string, rootDir?: string }} options
 */
export function scaffoldNewMini(options) {
    const rootDir = options.rootDir || DEFAULT_ROOT;
    const category = (options.category || "").trim().toLowerCase();
    const slug = (options.name || "").trim();

    validateInputs(category, slug);

    const targetDir = path.join(rootDir, "projects", category, slug);
    if (fs.existsSync(targetDir)) {
        throw new Error(
            `Target directory already exists: projects/${category}/${slug}/`
        );
    }

    // Also check if another category already uses this project slug
    const projectsRoot = path.join(rootDir, "projects");
    if (fs.existsSync(projectsRoot)) {
        for (const existingCategory of fs.readdirSync(projectsRoot)) {
            const candidate = path.join(projectsRoot, existingCategory, slug);
            if (fs.existsSync(candidate)) {
                throw new Error(
                    `A mini named "${slug}" already exists under projects/${existingCategory}/${slug}/`
                );
            }
        }
    }

    const displayTitle = options.title || slugToTitle(slug);
    const description =
        options.description ||
        `Interactive ${displayTitle} browser utility built for Cradle.`;
    const relativePath = `projects/${category}/${slug}/`;

    const registryEntry = {
        name: displayTitle,
        slug,
        category,
        path: relativePath,
        description,
    };

    // Validate and update data/projects.json first so duplicate registry entries abort cleanly
    registerProjectEntry(rootDir, registryEntry);

    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(
        path.join(targetDir, "index.html"),
        buildIndexHtml(displayTitle, description),
        "utf8"
    );
    fs.writeFileSync(path.join(targetDir, "style.css"), buildStyleCss(), "utf8");
    fs.writeFileSync(
        path.join(targetDir, "script.js"),
        buildScriptJs(slug, displayTitle),
        "utf8"
    );
    fs.writeFileSync(
        path.join(targetDir, "ARCHITECTURE.md"),
        buildArchitectureMd(rootDir, category, slug, displayTitle, description),
        "utf8"
    );

    return {
        targetDir,
        relativePath,
        entry: registryEntry,
    };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
    try {
        const parsed = parseCliArgs(process.argv.slice(2));
        const result = scaffoldNewMini(parsed);
        console.log(`Created mini "${result.entry.name}" at ${result.relativePath}`);
        console.log("Registered entry in data/projects.json");
        console.log("Tip: Run `npm run generate-projects` if updating README.md table.");
    } catch (err) {
        console.error(`Error: ${err.message}`);
        process.exit(1);
    }
}
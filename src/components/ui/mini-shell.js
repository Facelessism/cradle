const TEMPLATE_HTML = `
  <style>
    :host {
      display: block;
      min-height: 100vh;
      background-color: var(--bg-surface, #05070d);
      color: var(--text-primary, #f8fafc);
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
        sans-serif;
      line-height: 1.5;
      box-sizing: border-box;
    }

    *,
    *::before,
    *::after {
      box-sizing: border-box;
    }

    .shell-header {
      max-width: var(--shell-max-width, 1080px);
      margin: 0 auto;
      padding: 1.25rem 1.25rem 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    .header-left {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.65rem;
    }

    .back-home-link {
      color: var(--accent-color, #38bdf8);
      text-decoration: none;
      font-weight: 600;
      font-size: 0.95rem;
    }

    .back-home-link:hover,
    .back-home-link:focus-visible {
      text-decoration: underline;
      outline-offset: 3px;
    }

    .category-badge {
      display: inline-block;
      padding: 0.15rem 0.6rem;
      border-radius: 999px;
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.25));
      color: var(--accent-color, #38bdf8);
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .category-badge[hidden] {
      display: none;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .theme-toggle {
      padding: 0.42rem 0.85rem;
      border-radius: 8px;
      border: 1px solid var(--border-color, rgba(148, 163, 184, 0.25));
      background: var(--bg-elevated, #0f1629);
      color: var(--text-primary, #f8fafc);
      font: inherit;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
    }

    .theme-toggle:hover,
    .theme-toggle:focus-visible {
      border-color: var(--accent-color, #38bdf8);
    }

    .shell-main {
      max-width: var(--shell-max-width, 1080px);
      margin: 0 auto;
      padding: 1.5rem 1.25rem 3rem;
    }

    .shell-intro {
      margin-bottom: 1.5rem;
    }

    .shell-title {
      margin: 0 0 0.4rem;
      font-size: 1.75rem;
      color: var(--text-primary, #f8fafc);
    }

    .shell-title[hidden] {
      display: none;
    }
  </style>

  <header class="shell-header" role="banner">
    <div class="header-left">
      <nav aria-label="Breadcrumb">
        <a class="back-home-link" href="../../../index.html" aria-label="Back to Home">
          ← Back to Home
        </a>
      </nav>
      <span class="category-badge" part="category-badge" hidden></span>
    </div>

    <div class="header-actions">
      <slot name="header-actions"></slot>
      <button
        type="button"
        class="theme-toggle"
        part="theme-toggle"
        aria-label="Toggle color theme"
        title="Toggle light or dark theme"
      >
        Toggle Theme
      </button>
    </div>
  </header>

  <main class="shell-main" role="main">
    <div class="shell-intro">
      <h1 class="shell-title" part="title" hidden></h1>
      <slot name="description"></slot>
    </div>
    <slot></slot>
  </main>
`;

const BaseHTMLElement =
    typeof globalThis.HTMLElement === "function"
        ? globalThis.HTMLElement
        : class { };

export class CradleMiniShell extends BaseHTMLElement {
    static get observedAttributes() {
        return ["title", "category", "home-href"];
    }

    constructor() {
        super();
        const root = this.attachShadow({ mode: "open" });
        root.innerHTML = TEMPLATE_HTML;

        this._homeLink = root.querySelector(".back-home-link");
        this._categoryBadge = root.querySelector(".category-badge");
        this._titleEl = root.querySelector(".shell-title");
        this._themeBtn = root.querySelector(".theme-toggle");

        this._onThemeToggleClick = () => {
            const rootEl = globalThis.document?.documentElement;
            if (rootEl) {
                const current = rootEl.getAttribute("data-theme") || "dark";
                const next = current === "light" ? "dark" : "light";
                rootEl.setAttribute("data-theme", next);
                try {
                    globalThis.localStorage?.setItem("cradle:theme", next);
                } catch {
                    // Ignore restricted storage environments
                }
            }
            this.dispatchEvent(
                new CustomEvent("cradle-theme-toggle", {
                    bubbles: true,
                    composed: true,
                })
            );
        };

        this._themeBtn?.addEventListener("click", this._onThemeToggleClick);
    }

    connectedCallback() {
        this._syncHomeHref();
        this._syncTitle();
        this._syncCategory();
    }

    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) return;
        if (name === "home-href") {
            this._syncHomeHref();
        } else if (name === "title") {
            this._syncTitle();
        } else if (name === "category") {
            this._syncCategory();
        }
    }

    get title() {
        return this.getAttribute("title") || "";
    }

    set title(value) {
        if (value === null || value === undefined || value === "") {
            this.removeAttribute("title");
        } else {
            this.setAttribute("title", String(value));
        }
    }

    get category() {
        return this.getAttribute("category") || "";
    }

    set category(value) {
        if (value === null || value === undefined || value === "") {
            this.removeAttribute("category");
        } else {
            this.setAttribute("category", String(value));
        }
    }

    get homeHref() {
        return this.getAttribute("home-href") || "../../../index.html";
    }

    set homeHref(value) {
        if (value === null || value === undefined || value === "") {
            this.removeAttribute("home-href");
        } else {
            this.setAttribute("home-href", String(value));
        }
    }

    _syncHomeHref() {
        if (!this._homeLink) return;
        const href = this.getAttribute("home-href") || "../../../index.html";
        this._homeLink.setAttribute("href", href);
    }

    _syncTitle() {
        if (!this._titleEl) return;
        const text = (this.getAttribute("title") || "").trim();
        this._titleEl.textContent = text;
        if (text) {
            this._titleEl.removeAttribute("hidden");
            this._titleEl.hidden = false;
        } else {
            this._titleEl.setAttribute("hidden", "");
            this._titleEl.hidden = true;
        }
    }

    _syncCategory() {
        if (!this._categoryBadge) return;
        const text = (this.getAttribute("category") || "").trim();
        this._categoryBadge.textContent = text;
        if (text) {
            this._categoryBadge.removeAttribute("hidden");
            this._categoryBadge.hidden = false;
        } else {
            this._categoryBadge.setAttribute("hidden", "");
            this._categoryBadge.hidden = true;
        }
    }
}

export function registerMiniShell(registry = globalThis.customElements) {
    if (registry && typeof registry.get === "function" && !registry.get("cradle-mini-shell")) {
        registry.define("cradle-mini-shell", CradleMiniShell);
    }
    return CradleMiniShell;
}

registerMiniShell();
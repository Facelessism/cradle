import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

function createDomShim() {
    class MiniNode {
        constructor(tagName = "") {
            this.tagName = tagName.toUpperCase();
            this.attributes = new Map();
            this.children = [];
            this.textContent = "";
            this.hidden = false;
            this.listeners = new Map();
        }

        setAttribute(name, value) {
            this.attributes.set(name, String(value));
            if (name === "hidden") this.hidden = true;
        }

        getAttribute(name) {
            return this.attributes.has(name) ? this.attributes.get(name) : null;
        }

        removeAttribute(name) {
            this.attributes.delete(name);
            if (name === "hidden") this.hidden = false;
        }

        hasAttribute(name) {
            return this.attributes.has(name);
        }

        addEventListener(type, handler) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(handler);
        }

        dispatchEvent(event) {
            const list = this.listeners.get(event.type) || [];
            for (const fn of list) fn(event);
            return true;
        }
    }

    class MiniShadowRoot {
        constructor() {
            this._html = "";
            this.elements = new Map();
        }

        set innerHTML(markup) {
            this._html = markup;
            this._buildElements(markup);
        }

        get innerHTML() {
            return this._html;
        }

        _buildElements(markup) {
            const makeEl = (tag, attrs) => {
                const el = new MiniNode(tag);
                const attrRegex = /([a-zA-Z0-9_-]+)(?:="([^"]*)")?/g;
                let match;
                while ((match = attrRegex.exec(attrs)) !== null) {
                    el.setAttribute(match[1], match[2] ?? "");
                }
                return el;
            };

            const headerMatch = markup.match(/<header([^>]*)>/i);
            if (headerMatch) this.elements.set("header", makeEl("header", headerMatch[1]));

            const navMatch = markup.match(/<nav([^>]*)>/i);
            if (navMatch) this.elements.set("nav", makeEl("nav", navMatch[1]));

            const linkMatch = markup.match(/<a([^>]*)>/i);
            if (linkMatch) this.elements.set(".back-home-link", makeEl("a", linkMatch[1]));

            const badgeMatch = markup.match(/<span class="category-badge"([^>]*)>/i);
            if (badgeMatch) {
                this.elements.set(".category-badge", makeEl("span", `class="category-badge"${badgeMatch[1]}`));
            }

            const titleMatch = markup.match(/<h1 class="shell-title"([^>]*)>/i);
            if (titleMatch) {
                this.elements.set(".shell-title", makeEl("h1", `class="shell-title"${titleMatch[1]}`));
            }

            const btnMatch = markup.match(/<button([\s\S]*?)>/i);
            if (btnMatch) this.elements.set(".theme-toggle", makeEl("button", btnMatch[1]));

            const mainMatch = markup.match(/<main([^>]*)>/i);
            if (mainMatch) this.elements.set("main", makeEl("main", mainMatch[1]));

            const slotMatches = [...markup.matchAll(/<slot([^>]*)>/gi)];
            this.elements.set(
                "slots",
                slotMatches.map((m) => makeEl("slot", m[1]))
            );
        }

        querySelector(selector) {
            return this.elements.get(selector) || null;
        }

        querySelectorAll(selector) {
            if (selector === "slot") return this.elements.get("slots") || [];
            const found = this.elements.get(selector);
            return found ? [found] : [];
        }
    }

    class MiniHTMLElement extends MiniNode {
        constructor() {
            super("cradle-mini-shell");
            this.shadowRoot = null;
        }

        attachShadow(init) {
            this.shadowRoot = new MiniShadowRoot(init);
            return this.shadowRoot;
        }

        setAttribute(name, value) {
            const oldVal = this.getAttribute(name);
            super.setAttribute(name, value);
            if (typeof this.attributeChangedCallback === "function") {
                this.attributeChangedCallback(name, oldVal, String(value));
            }
        }

        removeAttribute(name) {
            const oldVal = this.getAttribute(name);
            super.removeAttribute(name);
            if (typeof this.attributeChangedCallback === "function") {
                this.attributeChangedCallback(name, oldVal, null);
            }
        }
    }

    const registryMap = new Map();
    const customElements = {
        define(name, ctor) {
            registryMap.set(name, ctor);
        },
        get(name) {
            return registryMap.get(name);
        },
    };

    globalThis.HTMLElement = MiniHTMLElement;
    globalThis.customElements = customElements;
    globalThis.CustomEvent = class CustomEvent {
        constructor(type, init = {}) {
            this.type = type;
            this.bubbles = Boolean(init.bubbles);
            this.composed = Boolean(init.composed);
        }
    };
}

createDomShim();
const { CradleMiniShell, registerMiniShell } = await import(
    "../src/components/ui/mini-shell.js"
);

describe("<cradle-mini-shell> Web Component", () => {
    let shell;

    beforeEach(() => {
        registerMiniShell();
        shell = new CradleMiniShell();
        shell.connectedCallback();
    });

    it("registers <cradle-mini-shell> in the customElements registry", () => {
        assert.equal(globalThis.customElements.get("cradle-mini-shell"), CradleMiniShell);
    });

    it("uses Shadow DOM slots and Cradle CSS custom property tokens", () => {
        const cssText = shell.shadowRoot.innerHTML;
        assert.match(cssText, /var\(--bg-surface/);
        assert.match(cssText, /var\(--text-primary/);
        assert.match(cssText, /var\(--accent-color/);

        const slots = shell.shadowRoot.querySelectorAll("slot");
        const slotNames = slots.map((s) => s.getAttribute("name") || "default");
        assert.deepEqual(slotNames, ["header-actions", "description", "default"]);
    });

    it("reflects title, category, and home-href attributes and properties accurately", () => {
        const link = shell.shadowRoot.querySelector(".back-home-link");
        const titleEl = shell.shadowRoot.querySelector(".shell-title");
        const badgeEl = shell.shadowRoot.querySelector(".category-badge");

        assert.equal(link.getAttribute("href"), "../../../index.html");
        assert.equal(titleEl.hidden, true);
        assert.equal(badgeEl.hidden, true);

        shell.setAttribute("title", "Fourier Series Visualizer");
        shell.setAttribute("category", "math");
        shell.setAttribute("home-href", "../../index.html");

        assert.equal(shell.title, "Fourier Series Visualizer");
        assert.equal(shell.category, "math");
        assert.equal(shell.homeHref, "../../index.html");

        assert.equal(titleEl.textContent, "Fourier Series Visualizer");
        assert.equal(titleEl.hidden, false);
        assert.equal(badgeEl.textContent, "math");
        assert.equal(badgeEl.hidden, false);
        assert.equal(link.getAttribute("href"), "../../index.html");

        shell.title = "";
        shell.category = "";
        shell.homeHref = "";
        assert.equal(titleEl.hidden, true);
        assert.equal(badgeEl.hidden, true);
        assert.equal(link.getAttribute("href"), "../../../index.html");
    });

    it("defines accessible ARIA landmark structure and controls", () => {
        const header = shell.shadowRoot.querySelector("header");
        const nav = shell.shadowRoot.querySelector("nav");
        const main = shell.shadowRoot.querySelector("main");
        const homeLink = shell.shadowRoot.querySelector(".back-home-link");
        const themeBtn = shell.shadowRoot.querySelector(".theme-toggle");

        assert.equal(header.getAttribute("role"), "banner");
        assert.equal(nav.getAttribute("aria-label"), "Breadcrumb");
        assert.equal(main.getAttribute("role"), "main");
        assert.equal(homeLink.getAttribute("aria-label"), "Back to Home");
        assert.equal(themeBtn.getAttribute("aria-label"), "Toggle color theme");
    });
});
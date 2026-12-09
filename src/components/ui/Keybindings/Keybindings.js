/**
 * Cradle UI — Keybindings Component & Controller
 * ───────────────────────────────────────────────
 * Reusable, zero-dependency keyboard control customization system for Cradle
 * games and interactive minis.
 *
 * Features:
 *  - Normalizes keyboard inputs across lower/upper case, Caps Lock, Space,
 *    Numpad, and physical key codes
 *  - Persists user-customized keybindings via CradleStorage (`cradle:<id>:keybindings`)
 *  - Detects & resolves key conflicts within configurable scopes (auto-swap)
 *  - Provides an accessible Settings / Key Controls modal with live capture,
 *    optional one-click presets (e.g. Arrows / WASD / IJKL), action search,
 *    and per-action reset
 *  - Guards against editable elements, modifier combos, modal-open states,
 *    and accidental Spacebar button re-activation on keyup
 *
 * UMD exports:
 *  - Browser: window.CradleKeybinds
 *  - Node:    require("src/components/ui/Keybindings/Keybindings.js")
 */
(function (global) {
  "use strict";

  const STYLE_ID = "cradle-keybinds-styles";
  const STORAGE_KEY_SUFFIX = "keybindings";
  const MODIFIER_ONLY_KEYS = new Set([
    "Shift",
    "ShiftLeft",
    "ShiftRight",
    "Control",
    "ControlLeft",
    "ControlRight",
    "Alt",
    "AltLeft",
    "AltRight",
    "Meta",
    "MetaLeft",
    "MetaRight",
    "CapsLock",
    "NumLock",
    "ScrollLock",
    "OS",
    "ContextMenu",
    "Dead",
    "Unidentified",
    "Process",
  ]);

  const SPECIAL_KEY_NAMES = new Map([
    [" ", "Space"],
    ["space", "Space"],
    ["spacebar", "Space"],
    ["arrowup", "ArrowUp"],
    ["up", "ArrowUp"],
    ["arrowdown", "ArrowDown"],
    ["down", "ArrowDown"],
    ["arrowleft", "ArrowLeft"],
    ["left", "ArrowLeft"],
    ["arrowright", "ArrowRight"],
    ["right", "ArrowRight"],
    ["enter", "Enter"],
    ["return", "Enter"],
    ["numpadenter", "Enter"],
    ["escape", "Escape"],
    ["esc", "Escape"],
    ["backspace", "Backspace"],
    ["delete", "Delete"],
    ["del", "Delete"],
    ["tab", "Tab"],
    ["home", "Home"],
    ["end", "End"],
    ["pageup", "PageUp"],
    ["pagedown", "PageDown"],
    ["numpadadd", "+"],
    ["numpadsubtract", "-"],
    ["numpadmultiply", "*"],
    ["numpaddivide", "/"],
  ]);

  const DISPLAY_LABELS = new Map([
    ["ArrowUp", "↑"],
    ["ArrowDown", "↓"],
    ["ArrowLeft", "←"],
    ["ArrowRight", "→"],
    ["Space", "␣ Space"],
    ["Enter", "↵ Enter"],
    ["Escape", "Esc"],
    ["Backspace", "⌫ Backspace"],
    ["Delete", "Del"],
    ["Tab", "Tab"],
    ["Home", "Home"],
    ["End", "End"],
    ["PageUp", "PgUp"],
    ["PageDown", "PgDn"],
  ]);

  /**
   * Normalizes a KeyboardEvent or key/code string into a canonical key token.
   * Lowercase and uppercase letters ("a" / "A" / "KeyA") normalize to lowercase
   * so keys work regardless of Caps Lock or Shift.
   *
   * @param {KeyboardEvent|{key?:string, code?:string}|string|null|undefined} input
   * @returns {string}
   */
  function normalizeKey(input) {
    if (!input) return "";

    let rawKey = "";
    let rawCode = "";

    if (typeof input === "string") {
      rawKey = input;
    } else if (typeof input === "object") {
      rawKey = typeof input.key === "string" ? input.key : "";
      rawCode = typeof input.code === "string" ? input.code : "";
    }

    if (MODIFIER_ONLY_KEYS.has(rawKey) || MODIFIER_ONLY_KEYS.has(rawCode)) {
      return "";
    }

    // Check rawKey first; if rawKey is empty or whitespace-only (other than single space), fall back to rawCode
    let candidate = rawKey;
    if (!candidate) {
      candidate = rawCode;
    }
    if (!candidate) return "";

    const lower = candidate.toLowerCase();
    if (SPECIAL_KEY_NAMES.has(lower)) {
      return SPECIAL_KEY_NAMES.get(lower);
    }

    // Handle physical code forms like "KeyW", "Digit1", "Numpad4"
    const keyCodeMatch = /^Key([A-Z])$/i.exec(candidate);
    if (keyCodeMatch) {
      return keyCodeMatch[1].toLowerCase();
    }

    const digitMatch = /^(?:Digit|Numpad)([0-9])$/i.exec(candidate);
    if (digitMatch) {
      return digitMatch[1];
    }

    const fnMatch = /^F([1-9]|1[0-2])$/i.exec(candidate);
    if (fnMatch) {
      return "F" + fnMatch[1];
    }

    if (candidate.length === 1) {
      return candidate.toLowerCase();
    }

    // If rawKey was non-ASCII or unusual (e.g. non-Latin keyboard layout), try rawCode
    if (rawCode && rawCode !== candidate) {
      const codeFallback = normalizeKey(rawCode);
      if (codeFallback) return codeFallback;
    }

    return candidate;
  }

  /**
   * Converts a canonical key token into a concise human-readable label.
   *
   * @param {string} keyToken
   * @returns {string}
   */
  function formatKeyLabel(keyToken) {
    const normalized = normalizeKey(keyToken);
    if (!normalized) return "Unassigned";

    if (DISPLAY_LABELS.has(normalized)) {
      return DISPLAY_LABELS.get(normalized);
    }

    if (normalized.length === 1) {
      return normalized.toUpperCase();
    }

    return normalized;
  }

  /**
   * Normalizes action definitions.
   *
   * @param {Array<Object>} actions
   * @returns {Array<Object>}
   */
  function normalizeActions(actions) {
    if (!Array.isArray(actions)) return [];
    const seen = new Set();
    const result = [];

    for (const item of actions) {
      if (!item || typeof item.id !== "string" || !item.id.trim()) continue;
      const id = item.id.trim();
      if (seen.has(id)) continue;
      seen.add(id);

      const defaultKey = normalizeKey(item.defaultKey);
      if (!defaultKey) continue;

      const defaultAliases = Array.isArray(item.defaultAliases)
        ? item.defaultAliases.map(normalizeKey).filter(Boolean)
        : [];

      result.push({
        id,
        label:
          typeof item.label === "string" && item.label.trim()
            ? item.label.trim()
            : id,
        description:
          typeof item.description === "string" ? item.description.trim() : "",
        group:
          typeof item.group === "string" && item.group.trim()
            ? item.group.trim()
            : "Controls",
        scope:
          typeof item.scope === "string" && item.scope.trim()
            ? item.scope.trim()
            : "default",
        defaultKey,
        defaultAliases,
      });
    }

    return result;
  }

  /**
   * Builds a fresh map of { [actionId]: defaultKey }.
   *
   * @param {Array<Object>} actions
   * @returns {Object<string, string>}
   */
  function buildDefaultBindings(actions) {
    const normalized = normalizeActions(actions);
    const defaults = {};
    for (const action of normalized) {
      defaults[action.id] = action.defaultKey;
    }
    return defaults;
  }

  /**
   * Determines whether two action scopes can conflict with one another.
   *
   * @param {string} scopeA
   * @param {string} scopeB
   * @returns {boolean}
   */
  function scopesOverlap(scopeA, scopeB) {
    if (scopeA === "global" || scopeB === "global") return true;
    return scopeA === scopeB;
  }

  /**
   * Validates a loaded bindings object against declared actions.
   *
   * @param {Array<Object>} actions
   * @param {Object|null|undefined} candidate
   * @returns {Object<string, string>}
   */
  function sanitizeBindings(actions, candidate) {
    const normalizedActions = normalizeActions(actions);
    const defaults = buildDefaultBindings(normalizedActions);
    const result = { ...defaults };

    if (
      !candidate ||
      typeof candidate !== "object" ||
      Array.isArray(candidate)
    ) {
      return result;
    }

    for (const action of normalizedActions) {
      if (Object.prototype.hasOwnProperty.call(candidate, action.id)) {
        const key = normalizeKey(candidate[action.id]);
        if (key) {
          result[action.id] = key;
        }
      }
    }

    for (let i = 0; i < normalizedActions.length; i++) {
      const a = normalizedActions[i];
      for (let j = i + 1; j < normalizedActions.length; j++) {
        const b = normalizedActions[j];
        if (scopesOverlap(a.scope, b.scope) && result[a.id] === result[b.id]) {
          result[b.id] = defaults[b.id];
        }
      }
    }

    return result;
  }

  /**
   * Finds another action in an overlapping scope that already uses `candidateKey`.
   *
   * @param {Object<string, string>} bindings
   * @param {string} targetActionId
   * @param {string} candidateKey
   * @param {Array<Object>} actions
   * @returns {Object|null}
   */
  function findKeyConflict(bindings, targetActionId, candidateKey, actions) {
    const normalizedActions = normalizeActions(actions);
    const targetAction = normalizedActions.find(a => a.id === targetActionId);
    const normalizedKey = normalizeKey(candidateKey);
    if (!targetAction || !normalizedKey) return null;

    for (const action of normalizedActions) {
      if (action.id === targetActionId) continue;
      if (!scopesOverlap(targetAction.scope, action.scope)) continue;
      if (normalizeKey(bindings[action.id]) === normalizedKey) {
        return action;
      }
    }
    return null;
  }

  /**
   * Updates `actionId` to `newKey`, swapping if `newKey` is already bound in an overlapping scope.
   *
   * @param {Object<string, string>} bindings
   * @param {string} actionId
   * @param {string} newKey
   * @param {Array<Object>} actions
   * @returns {{ bindings: Object<string, string>, changed: boolean, swappedWith: Object|null }}
   */
  function resolveBindingChange(bindings, actionId, newKey, actions) {
    const normalizedActions = normalizeActions(actions);
    const target = normalizedActions.find(a => a.id === actionId);
    const normalizedKey = normalizeKey(newKey);

    if (!target || !normalizedKey) {
      return { bindings: { ...bindings }, changed: false, swappedWith: null };
    }

    const next = sanitizeBindings(normalizedActions, bindings);
    const previousKey = next[actionId];
    if (previousKey === normalizedKey) {
      return { bindings: next, changed: false, swappedWith: null };
    }

    const conflict = findKeyConflict(
      next,
      actionId,
      normalizedKey,
      normalizedActions
    );

    if (conflict) {
      next[conflict.id] = previousKey;
    }
    next[actionId] = normalizedKey;

    return {
      bindings: next,
      changed: true,
      swappedWith: conflict,
    };
  }

  function matchNormalizedToken(pressedKey, bindings, scopedActions) {
    if (!pressedKey) return null;

    for (const action of scopedActions) {
      if (normalizeKey(bindings[action.id]) === pressedKey) {
        return action.id;
      }
    }

    const claimedKeys = new Set(
      scopedActions.map(a => normalizeKey(bindings[a.id])).filter(Boolean)
    );
    if (claimedKeys.has(pressedKey)) {
      return null;
    }

    for (const action of scopedActions) {
      if (
        normalizeKey(bindings[action.id]) === action.defaultKey &&
        action.defaultAliases.includes(pressedKey)
      ) {
        return action.id;
      }
    }

    return null;
  }

  /**
   * Matches an incoming KeyboardEvent (or key string) against active bindings.
   * Checks normalized `event.key` first (case-insensitive, Space-normalized),
   * and falls back to `event.code` (e.g. Shift+Digit or non-Latin layouts).
   *
   * @param {KeyboardEvent|{key?:string, code?:string}|string} eventOrKey
   * @param {Object<string, string>} bindings
   * @param {Array<Object>} actions
   * @param {string|null} [activeScope=null]
   * @returns {string|null}
   */
  function matchActionForEvent(
    eventOrKey,
    bindings,
    actions,
    activeScope = null
  ) {
    if (!eventOrKey) return null;

    const normalizedActions = normalizeActions(actions);
    const scopedActions = activeScope
      ? normalizedActions.filter(
          a => a.scope === activeScope || a.scope === "global"
        )
      : normalizedActions;

    const primaryKey = normalizeKey(eventOrKey);
    const primaryMatch = matchNormalizedToken(
      primaryKey,
      bindings,
      scopedActions
    );
    if (primaryMatch) return primaryMatch;

    if (
      typeof eventOrKey === "object" &&
      typeof eventOrKey.code === "string" &&
      eventOrKey.code
    ) {
      const codeKey = normalizeKey(eventOrKey.code);
      if (codeKey && codeKey !== primaryKey) {
        return matchNormalizedToken(codeKey, bindings, scopedActions);
      }
    }

    return null;
  }

  /**
   * Returns true if the event target is an editable form field.
   *
   * @param {EventTarget|null} target
   * @returns {boolean}
   */
  function isEditableElement(target) {
    if (!target || typeof target !== "object") return false;
    const tag = target.tagName ? String(target.tagName).toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      return true;
    }
    if (target.isContentEditable) return true;
    if (typeof target.getAttribute === "function") {
      const ce = target.getAttribute("contenteditable");
      if (ce !== null && ce !== "false") return true;
      const role = target.getAttribute("role");
      if (role === "textbox" || role === "searchbox") return true;
    }
    if (typeof target.closest === "function") {
      return Boolean(
        target.closest(
          "input, textarea, select, [contenteditable]:not([contenteditable='false']), [role='textbox'], [role='searchbox']"
        )
      );
    }
    return false;
  }

  /**
   * Counts how many bindings currently differ from their defaults.
   *
   * @param {Object<string, string>} bindings
   * @param {Array<Object>} actions
   * @returns {number}
   */
  function countCustomBindings(bindings, actions) {
    const normalizedActions = normalizeActions(actions);
    let count = 0;
    for (const action of normalizedActions) {
      if (normalizeKey(bindings[action.id]) !== action.defaultKey) {
        count++;
      }
    }
    return count;
  }

  /* ── Storage Adapter ──────────────────────────────────── */
  function createStorageAdapter(gameId) {
    const storageKey = `cradle:${gameId}:${STORAGE_KEY_SUFFIX}`;

    function read() {
      const cradleStorage = global.CradleStorage;
      if (cradleStorage && typeof cradleStorage.get === "function") {
        return cradleStorage.get(storageKey, null);
      }
      try {
        if (typeof global.localStorage !== "undefined") {
          const raw = global.localStorage.getItem(storageKey);
          return raw ? JSON.parse(raw) : null;
        }
      } catch {
        // Ignore restricted storage environments
      }
      return null;
    }

    function write(value) {
      const cradleStorage = global.CradleStorage;
      if (cradleStorage && typeof cradleStorage.set === "function") {
        return cradleStorage.set(storageKey, value);
      }
      try {
        if (typeof global.localStorage !== "undefined") {
          global.localStorage.setItem(storageKey, JSON.stringify(value));
          return true;
        }
      } catch {
        // Ignore restricted storage environments
      }
      return false;
    }

    return { storageKey, read, write };
  }

  /* ── Styles ───────────────────────────────────────────── */
  function injectStyles() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById(STYLE_ID)) return;

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .cradle-keybinds-btn {
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 0.45rem;
        padding: 0.5rem 0.95rem !important;
        min-height: 38px;
        white-space: nowrap;
        border-radius: var(--cradle-radius-sm, 8px);
        border: 1px solid rgba(56, 189, 248, 0.48) !important;
        background: linear-gradient(135deg, rgba(15, 23, 42, 0.92), rgba(30, 41, 59, 0.92)) !important;
        color: #f8fafc !important;
        font-family: var(--cradle-font, system-ui, -apple-system, sans-serif);
        font-size: 0.875rem;
        font-weight: 600;
        line-height: 1.2;
        cursor: pointer;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.25);
        transition:
          background-color var(--cradle-transition-fast, 0.15s ease),
          border-color var(--cradle-transition-fast, 0.15s ease),
          transform var(--cradle-transition-fast, 0.15s ease),
          box-shadow var(--cradle-transition-fast, 0.15s ease);
      }

      .cradle-keybinds-btn:hover {
        border-color: #38bdf8 !important;
        background: linear-gradient(135deg, rgba(30, 41, 59, 0.98), rgba(51, 65, 85, 0.98)) !important;
        box-shadow: 0 4px 16px rgba(56, 189, 248, 0.25);
        transform: translateY(-1px);
      }

      .cradle-keybinds-btn:focus-visible {
        outline: 2px solid #38bdf8 !important;
        outline-offset: 2px;
      }

      .cradle-keybinds-btn-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 18px;
        height: 18px;
        padding: 0 5px;
        border-radius: 999px;
        background: #38bdf8;
        color: #020617;
        font-size: 0.72rem;
        font-weight: 800;
      }

      .cradle-keybinds-btn-badge[hidden] {
        display: none;
      }

      .cradle-keybinds-btn--floating {
        position: fixed;
        top: 16px;
        right: 16px;
        z-index: 99990;
        border-radius: var(--cradle-radius-pill, 999px) !important;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
      }

      html.light-theme .cradle-keybinds-btn,
      :root[data-theme="light"] .cradle-keybinds-btn,
      body.light .cradle-keybinds-btn {
        background: #ffffff !important;
        color: #0f172a !important;
        border-color: rgba(37, 99, 235, 0.45) !important;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.08);
      }

      html.light-theme .cradle-keybinds-btn:hover,
      :root[data-theme="light"] .cradle-keybinds-btn:hover,
      body.light .cradle-keybinds-btn:hover {
        background: #eff6ff !important;
        border-color: #2563eb !important;
      }

      .cradle-keybinds-modal[hidden] {
        display: none;
      }

      .cradle-keybinds-modal {
        position: fixed;
        inset: 0;
        z-index: 100000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1rem;
      }

      .cradle-keybinds-overlay {
        position: absolute;
        inset: 0;
        background: rgba(2, 6, 23, 0.74);
        backdrop-filter: blur(5px);
      }

      .cradle-keybinds-dialog {
        position: relative;
        width: min(600px, 100%);
        max-height: min(88vh, 760px);
        display: flex;
        flex-direction: column;
        background: var(--cradle-surface, #0f172a);
        color: var(--cradle-text, #f8fafc);
        border: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.28));
        border-radius: var(--cradle-radius-lg, 16px);
        box-shadow: 0 24px 56px rgba(0, 0, 0, 0.55);
        overflow: hidden;
        font-family: var(--cradle-font, system-ui, -apple-system, sans-serif);
      }

      html.light-theme .cradle-keybinds-dialog,
      :root[data-theme="light"] .cradle-keybinds-dialog,
      body.light .cradle-keybinds-dialog {
        background: #ffffff;
        color: #0f172a;
        border-color: rgba(15, 23, 42, 0.16);
      }

      .cradle-keybinds-header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 1.1rem 1.25rem 0.9rem;
        border-bottom: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.2));
      }

      .cradle-keybinds-title {
        margin: 0;
        font-size: 1.15rem;
        font-weight: 700;
      }

      .cradle-keybinds-subtitle {
        margin: 0.25rem 0 0;
        font-size: 0.84rem;
        color: var(--cradle-text-muted, #94a3b8);
      }

      .cradle-keybinds-close {
        background: transparent;
        border: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.28));
        color: inherit;
        width: 34px;
        height: 34px;
        border-radius: 8px;
        font-size: 1rem;
        cursor: pointer;
        flex-shrink: 0;
      }

      .cradle-keybinds-close:hover {
        border-color: var(--cradle-accent, #38bdf8);
      }

      .cradle-keybinds-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        padding: 0.75rem 1.25rem;
        border-bottom: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.14));
        background: rgba(148, 163, 184, 0.05);
      }

      .cradle-keybinds-toolbar[hidden] {
        display: none;
      }

      .cradle-keybinds-presets {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.4rem;
      }

      .cradle-keybinds-preset-label {
        font-size: 0.78rem;
        font-weight: 700;
        color: var(--cradle-text-muted, #94a3b8);
        margin-right: 0.2rem;
      }

      .cradle-keybinds-preset-btn {
        padding: 0.3rem 0.65rem;
        border-radius: 999px;
        border: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.3));
        background: rgba(148, 163, 184, 0.08);
        color: inherit;
        font-size: 0.78rem;
        font-weight: 600;
        cursor: pointer;
      }

      .cradle-keybinds-preset-btn:hover {
        border-color: var(--cradle-accent, #38bdf8);
        background: rgba(56, 189, 248, 0.14);
      }

      .cradle-keybinds-search {
        flex: 1 1 180px;
        min-width: 140px;
        padding: 0.42rem 0.7rem;
        border-radius: 8px;
        border: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.28));
        background: rgba(15, 23, 42, 0.35);
        color: inherit;
        font-size: 0.85rem;
      }

      html.light-theme .cradle-keybinds-search,
      :root[data-theme="light"] .cradle-keybinds-search,
      body.light .cradle-keybinds-search {
        background: #f8fafc;
        border-color: rgba(15, 23, 42, 0.18);
      }

      .cradle-keybinds-close:focus-visible,
      .cradle-keybinds-key-btn:focus-visible,
      .cradle-keybinds-row-reset:focus-visible,
      .cradle-keybinds-preset-btn:focus-visible,
      .cradle-keybinds-search:focus-visible,
      .cradle-keybinds-footer-btn:focus-visible {
        outline: 2px solid var(--cradle-accent, #38bdf8);
        outline-offset: 2px;
      }

      .cradle-keybinds-body {
        padding: 0.9rem 1.25rem;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }

      .cradle-keybinds-group-title {
        margin: 0 0 0.5rem;
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--cradle-text-muted, #94a3b8);
      }

      .cradle-keybinds-list {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }

      .cradle-keybinds-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.6rem 0.75rem;
        border-radius: 10px;
        border: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.18));
        background: rgba(148, 163, 184, 0.06);
      }

      .cradle-keybinds-row.is-customized {
        border-color: rgba(56, 189, 248, 0.42);
        background: rgba(56, 189, 248, 0.08);
      }

      .cradle-keybinds-info {
        display: flex;
        flex-direction: column;
        min-width: 0;
        flex: 1;
      }

      .cradle-keybinds-label-row {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        flex-wrap: wrap;
      }

      .cradle-keybinds-label {
        font-size: 0.92rem;
        font-weight: 600;
      }

      .cradle-keybinds-custom-tag {
        padding: 0.1rem 0.42rem;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.18);
        color: #38bdf8;
        font-size: 0.68rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }

      .cradle-keybinds-desc {
        font-size: 0.78rem;
        color: var(--cradle-text-muted, #94a3b8);
      }

      .cradle-keybinds-actions {
        display: flex;
        align-items: center;
        gap: 0.4rem;
        flex-shrink: 0;
      }

      .cradle-keybinds-key-btn {
        min-width: 112px;
        padding: 0.42rem 0.75rem;
        border-radius: 8px;
        border: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.3));
        background: var(--cradle-surface-hover, #1e293b);
        color: inherit;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.85rem;
        font-weight: 700;
        cursor: pointer;
        text-align: center;
      }

      html.light-theme .cradle-keybinds-key-btn,
      :root[data-theme="light"] .cradle-keybinds-key-btn,
      body.light .cradle-keybinds-key-btn {
        background: #f1f5f9;
        color: #0f172a;
        border-color: rgba(15, 23, 42, 0.2);
      }

      .cradle-keybinds-key-btn.is-listening {
        border-color: #38bdf8;
        background: rgba(56, 189, 248, 0.2);
        color: #38bdf8;
        animation: cradle-keybind-pulse 1.1s ease-in-out infinite;
      }

      .cradle-keybinds-row-reset {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        border: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.25));
        background: transparent;
        color: inherit;
        font-size: 0.9rem;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .cradle-keybinds-row-reset:hover {
        border-color: var(--cradle-accent, #38bdf8);
      }

      .cradle-keybinds-row-reset[hidden] {
        display: none;
      }

      @keyframes cradle-keybind-pulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(56, 189, 248, 0.35); }
        50% { box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.12); }
      }

      .cradle-keybinds-empty {
        margin: 0.5rem 0;
        text-align: center;
        font-size: 0.88rem;
        color: var(--cradle-text-muted, #94a3b8);
      }

      .cradle-keybinds-status {
        margin: 0;
        padding: 0.55rem 1.25rem;
        font-size: 0.82rem;
        min-height: 2rem;
        color: var(--cradle-text-muted, #94a3b8);
        border-top: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.14));
      }

      .cradle-keybinds-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.85rem 1.25rem 1.1rem;
        border-top: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.2));
      }

      .cradle-keybinds-footer-btn {
        padding: 0.5rem 0.95rem;
        border-radius: 8px;
        border: 1px solid var(--cradle-border, rgba(148, 163, 184, 0.28));
        background: transparent;
        color: inherit;
        font-size: 0.875rem;
        font-weight: 600;
        cursor: pointer;
      }

      .cradle-keybinds-footer-btn--primary {
        background: var(--cradle-accent, #2563eb);
        border-color: var(--cradle-accent, #2563eb);
        color: #ffffff;
      }

      /* ── Bottom-left Live Active Keys Quick HUD ── */
      .cradle-keybinds-hud {
        position: fixed;
        bottom: 20px;
        left: 20px;
        z-index: 99990;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 0.45rem;
        max-width: min(520px, calc(100vw - 180px));
        font-family: var(--cradle-font, system-ui, -apple-system, sans-serif);
      }

      .cradle-keybinds-hud-panel {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
        padding: 0.55rem 0.65rem;
        border-radius: 12px;
        background: rgba(15, 23, 42, 0.9);
        backdrop-filter: blur(8px);
        border: 1px solid rgba(148, 163, 184, 0.25);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.38);
        max-height: 40vh;
        overflow-y: auto;
      }

      .cradle-keybinds-hud-panel[hidden] {
        display: none;
      }

      .cradle-keybinds-hud-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.25rem 0.5rem;
        border-radius: 8px;
        border: 1px solid rgba(148, 163, 184, 0.24);
        background: rgba(30, 41, 59, 0.85);
        color: #f8fafc;
        font-size: 0.76rem;
        cursor: pointer;
      }

      .cradle-keybinds-hud-chip:hover {
        border-color: #38bdf8;
      }

      .cradle-keybinds-hud-chip kbd {
        padding: 0.1rem 0.35rem;
        border-radius: 5px;
        background: rgba(56, 189, 248, 0.18);
        color: #7dd3fc;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 0.74rem;
        font-weight: 700;
      }

      .cradle-keybinds-hud-bar {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
      }

      .cradle-keybinds-hud-toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.5rem 0.85rem;
        border-radius: 9999px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(15, 23, 42, 0.82);
        backdrop-filter: blur(8px);
        color: #f8fafc;
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
      }

      .cradle-keybinds-hud-toggle:hover,
      .cradle-keybinds-hud-toggle:focus-visible,
      .cradle-keybinds-hud-chip:focus-visible {
        border-color: #38bdf8;
        outline: 2px solid #38bdf8;
        outline-offset: 2px;
      }

      html.light-theme .cradle-keybinds-hud-panel,
      :root[data-theme="light"] .cradle-keybinds-hud-panel,
      body.light .cradle-keybinds-hud-panel,
      html.light-theme .cradle-keybinds-hud-toggle,
      :root[data-theme="light"] .cradle-keybinds-hud-toggle,
      body.light .cradle-keybinds-hud-toggle {
        background: rgba(255, 255, 255, 0.94);
        color: #0f172a;
        border-color: rgba(15, 23, 42, 0.16);
      }

      html.light-theme .cradle-keybinds-hud-chip,
      :root[data-theme="light"] .cradle-keybinds-hud-chip,
      body.light .cradle-keybinds-hud-chip {
        background: #f1f5f9;
        color: #0f172a;
        border-color: rgba(15, 23, 42, 0.14);
      }

      html.light-theme .cradle-keybinds-hud-chip kbd,
      :root[data-theme="light"] .cradle-keybinds-hud-chip kbd,
      body.light .cradle-keybinds-hud-chip kbd {
        background: #dbeafe;
        color: #1d4ed8;
      }

      @media (prefers-reduced-motion: reduce) {
        .cradle-keybinds-btn,
        .cradle-keybinds-key-btn.is-listening {
          transition: none;
          animation: none;
        }
      }
    `;
    document.head.appendChild(style);
  }

  /**
   * Creates an interactive keybindings controller for a game/mini.
   *
   * @param {Object} options
   * @returns {Object} Controller instance
   */
  function createController(options = {}) {
    const gameId =
      typeof options.gameId === "string" && options.gameId.trim()
        ? options.gameId.trim()
        : "game";
    const title =
      typeof options.title === "string" && options.title.trim()
        ? options.title.trim()
        : "Game";
    const actions = normalizeActions(options.actions || []);
    const presets = Array.isArray(options.presets) ? options.presets : [];
    const storage = createStorageAdapter(gameId);

    let bindings = sanitizeBindings(actions, storage.read());
    let listeningActionId = null;
    let isModalOpen = false;
    let lastTriggerEl = null;
    let filterQuery = "";
    let suppressSpaceKeyupUntil = 0;

    let modalEl = null;
    let dialogEl = null;
    let bodyEl = null;
    let statusEl = null;
    let searchEl = null;
    let closeBtnEl = null;
    let resetBtnEl = null;
    let doneBtnEl = null;
    let hudEl = null;
    let hudPanelEl = null;
    let hudToggleBtnEl = null;
    let isHudExpanded = false;
    const triggerButtons = new Set();

    function renderHud() {
      if (!hudPanelEl) return;
      hudPanelEl.innerHTML = "";
      const activeScope =
        typeof options.getActiveScope === "function"
          ? options.getActiveScope()
          : null;
      const visible = activeScope
        ? actions.filter(a => a.scope === activeScope || a.scope === "global")
        : actions;

      for (const action of visible) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "cradle-keybinds-hud-chip";
        const keyLabel = formatKeyLabel(bindings[action.id]);
        chip.setAttribute(
          "aria-label",
          `Customize ${action.label} (currently ${keyLabel})`
        );

        const kbd = document.createElement("kbd");
        kbd.textContent = keyLabel;

        const nameSpan = document.createElement("span");
        nameSpan.textContent = action.label;

        chip.appendChild(kbd);
        chip.appendChild(nameSpan);
        chip.addEventListener("click", () => openSettings(chip, action.id));
        hudPanelEl.appendChild(chip);
      }
    }

    function ensureHud() {
      if (
        typeof document === "undefined" ||
        !document.body ||
        options.showQuickBar === false ||
        hudEl ||
        !actions.length
      ) {
        return;
      }
      injectStyles();

      hudEl = document.createElement("div");
      hudEl.className = "cradle-keybinds-hud";

      hudPanelEl = document.createElement("div");
      hudPanelEl.className = "cradle-keybinds-hud-panel";
      hudPanelEl.id = `cradle-kb-hud-${gameId}`;
      hudPanelEl.hidden = true;

      const bar = document.createElement("div");
      bar.className = "cradle-keybinds-hud-bar";

      hudToggleBtnEl = document.createElement("button");
      hudToggleBtnEl.type = "button";
      hudToggleBtnEl.className = "cradle-keybinds-hud-toggle";
      hudToggleBtnEl.setAttribute("aria-expanded", "false");
      hudToggleBtnEl.setAttribute("aria-controls", hudPanelEl.id);
      hudToggleBtnEl.textContent = `⌨️ Keys (${actions.length})`;
      hudToggleBtnEl.title = "View or customize active keyboard controls";
      hudToggleBtnEl.addEventListener("click", () => {
        isHudExpanded = !isHudExpanded;
        hudPanelEl.hidden = !isHudExpanded;
        hudToggleBtnEl.setAttribute(
          "aria-expanded",
          isHudExpanded ? "true" : "false"
        );
        if (isHudExpanded) renderHud();
      });

      bar.appendChild(hudToggleBtnEl);
      hudEl.appendChild(hudPanelEl);
      hudEl.appendChild(bar);
      document.body.appendChild(hudEl);
    }

    function updateTriggerBadges() {
      const customCount = countCustomBindings(bindings, actions);
      for (const btn of triggerButtons) {
        const badge = btn.querySelector?.(".cradle-keybinds-btn-badge");
        if (badge) {
          badge.hidden = customCount === 0;
          badge.textContent = String(customCount);
        }
      }
      if (isHudExpanded) {
        renderHud();
      }
    }

    function syncButtonTitles() {
      const titleMap = options.buttonTitles;
      if (!titleMap || typeof titleMap !== "object") return;
      for (const [actionId, entry] of Object.entries(titleMap)) {
        if (!entry) continue;
        const el =
          typeof entry.element === "string" && typeof document !== "undefined"
            ? document.querySelector(entry.element)
            : entry.element;
        if (!el) continue;
        const base =
          entry.label ||
          el.dataset?.cradleBaseTitle ||
          el.getAttribute?.("aria-label") ||
          el.textContent?.trim() ||
          "";
        if (el.dataset && !el.dataset.cradleBaseTitle) {
          el.dataset.cradleBaseTitle = base;
        }
        el.title = `${base} (${getLabel(actionId)})`;
      }
    }

    function getDialogFocusableElements() {
      if (!dialogEl || typeof dialogEl.querySelectorAll !== "function") {
        return [];
      }
      const candidates = dialogEl.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      return Array.from(candidates).filter(el => {
        if (!el || el.hidden || el.disabled) return false;
        if (typeof el.closest === "function" && el.closest("[hidden]")) {
          return false;
        }
        return true;
      });
    }

    function notifyChange(meta) {
      updateTriggerBadges();
      syncButtonTitles();
      if (typeof options.onChange === "function") {
        options.onChange({ ...bindings }, meta || {});
      }
      if (typeof document !== "undefined" && document.dispatchEvent) {
        document.dispatchEvent(
          new CustomEvent("cradle:keybindschange", {
            bubbles: true,
            detail: { gameId, bindings: { ...bindings }, ...(meta || {}) },
          })
        );
      }
    }

    function setStatus(message) {
      if (statusEl) {
        statusEl.textContent = message;
      }
    }

    function stopListening() {
      listeningActionId = null;
      renderRows();
    }

    function renderRows() {
      if (!bodyEl) return;
      bodyEl.innerHTML = "";

      const q = filterQuery.trim().toLowerCase();
      const visibleActions = q
        ? actions.filter(
            a =>
              a.label.toLowerCase().includes(q) ||
              a.group.toLowerCase().includes(q) ||
              formatKeyLabel(bindings[a.id]).toLowerCase().includes(q)
          )
        : actions;

      if (!visibleActions.length) {
        const empty = document.createElement("p");
        empty.className = "cradle-keybinds-empty";
        empty.textContent = "No matching controls found.";
        bodyEl.appendChild(empty);
        return;
      }

      const groups = new Map();
      for (const action of visibleActions) {
        if (!groups.has(action.group)) groups.set(action.group, []);
        groups.get(action.group).push(action);
      }

      for (const [groupName, groupActions] of groups.entries()) {
        const section = document.createElement("div");

        const heading = document.createElement("h3");
        heading.className = "cradle-keybinds-group-title";
        heading.textContent = groupName;
        section.appendChild(heading);

        const list = document.createElement("div");
        list.className = "cradle-keybinds-list";

        for (const action of groupActions) {
          const isCustomized =
            normalizeKey(bindings[action.id]) !== action.defaultKey;
          const row = document.createElement("div");
          row.className =
            "cradle-keybinds-row" + (isCustomized ? " is-customized" : "");

          const info = document.createElement("div");
          info.className = "cradle-keybinds-info";

          const labelRow = document.createElement("div");
          labelRow.className = "cradle-keybinds-label-row";

          const labelEl = document.createElement("span");
          labelEl.className = "cradle-keybinds-label";
          labelEl.textContent = action.label;
          labelRow.appendChild(labelEl);

          if (isCustomized) {
            const customTag = document.createElement("span");
            customTag.className = "cradle-keybinds-custom-tag";
            customTag.textContent = "Custom";
            labelRow.appendChild(customTag);
          }

          info.appendChild(labelRow);

          if (action.description) {
            const descEl = document.createElement("span");
            descEl.className = "cradle-keybinds-desc";
            descEl.textContent = action.description;
            info.appendChild(descEl);
          }

          const isListening = listeningActionId === action.id;
          const keyLabel = formatKeyLabel(bindings[action.id]);

          const actionsCol = document.createElement("div");
          actionsCol.className = "cradle-keybinds-actions";

          const keyBtn = document.createElement("button");
          keyBtn.type = "button";
          keyBtn.className =
            "cradle-keybinds-key-btn" + (isListening ? " is-listening" : "");
          keyBtn.textContent = isListening ? "Press any key…" : keyLabel;
          keyBtn.setAttribute(
            "aria-label",
            isListening
              ? `Press a new key for ${action.label}, or Escape to cancel`
              : `Change key for ${action.label}, currently ${keyLabel}`
          );

          keyBtn.addEventListener("click", () => {
            if (listeningActionId === action.id) {
              stopListening();
              setStatus("Rebind cancelled.");
              return;
            }
            listeningActionId = action.id;
            renderRows();
            setStatus(
              `Press any key (lowercase, uppercase, or Space) for "${action.label}" — Esc to cancel.`
            );
          });

          const rowResetBtn = document.createElement("button");
          rowResetBtn.type = "button";
          rowResetBtn.className = "cradle-keybinds-row-reset";
          rowResetBtn.textContent = "↺";
          rowResetBtn.title = `Reset ${action.label} to ${formatKeyLabel(action.defaultKey)}`;
          rowResetBtn.setAttribute(
            "aria-label",
            `Reset ${action.label} to default (${formatKeyLabel(action.defaultKey)})`
          );
          rowResetBtn.hidden = !isCustomized;
          rowResetBtn.addEventListener("click", () => {
            const outcome = setBinding(action.id, action.defaultKey);
            setStatus(
              outcome.swappedWith
                ? `Reset "${action.label}" to ${formatKeyLabel(action.defaultKey)} (swapped with "${outcome.swappedWith.label}").`
                : `Reset "${action.label}" to ${formatKeyLabel(action.defaultKey)}.`
            );
          });

          actionsCol.appendChild(keyBtn);
          actionsCol.appendChild(rowResetBtn);

          row.appendChild(info);
          row.appendChild(actionsCol);
          list.appendChild(row);
        }

        section.appendChild(list);
        bodyEl.appendChild(section);
      }
    }

    function applyPreset(preset) {
      if (!preset || !preset.bindings || typeof preset.bindings !== "object") {
        return;
      }
      let next = { ...bindings };
      for (const [actionId, targetKey] of Object.entries(preset.bindings)) {
        const res = resolveBindingChange(next, actionId, targetKey, actions);
        next = res.bindings;
      }
      bindings = sanitizeBindings(actions, next);
      listeningActionId = null;
      storage.write(bindings);
      renderRows();
      notifyChange({ preset: preset.label || "custom" });
      setStatus(`Applied "${preset.label || "Preset"}" controls.`);
    }

    function ensureModal() {
      if (typeof document === "undefined" || modalEl) return;
      injectStyles();

      modalEl = document.createElement("div");
      modalEl.className = "cradle-keybinds-modal";
      modalEl.setAttribute("role", "dialog");
      modalEl.setAttribute("aria-modal", "true");
      modalEl.setAttribute("aria-labelledby", `cradle-kb-title-${gameId}`);
      modalEl.hidden = true;

      const overlay = document.createElement("div");
      overlay.className = "cradle-keybinds-overlay";
      overlay.addEventListener("click", closeSettings);

      const dialog = document.createElement("div");
      dialog.className = "cradle-keybinds-dialog";
      dialogEl = dialog;

      const header = document.createElement("div");
      header.className = "cradle-keybinds-header";

      const headerText = document.createElement("div");
      const titleEl = document.createElement("h2");
      titleEl.id = `cradle-kb-title-${gameId}`;
      titleEl.className = "cradle-keybinds-title";
      titleEl.textContent = "Keyboard Controls Settings";

      const subtitleEl = document.createElement("p");
      subtitleEl.className = "cradle-keybinds-subtitle";
      subtitleEl.textContent = `${title} — works with lowercase, uppercase, and Space. Click a key to change it.`;

      headerText.appendChild(titleEl);
      headerText.appendChild(subtitleEl);

      closeBtnEl = document.createElement("button");
      closeBtnEl.type = "button";
      closeBtnEl.className = "cradle-keybinds-close";
      closeBtnEl.setAttribute("aria-label", "Close keyboard controls settings");
      closeBtnEl.textContent = "✕";
      closeBtnEl.addEventListener("click", closeSettings);

      header.appendChild(headerText);
      header.appendChild(closeBtnEl);

      // Toolbar: optional quick presets + search filter
      const showToolbar = presets.length > 0 || actions.length > 6;
      const toolbarEl = document.createElement("div");
      toolbarEl.className = "cradle-keybinds-toolbar";
      toolbarEl.hidden = !showToolbar;

      if (presets.length > 0) {
        const presetWrap = document.createElement("div");
        presetWrap.className = "cradle-keybinds-presets";

        const presetLabel = document.createElement("span");
        presetLabel.className = "cradle-keybinds-preset-label";
        presetLabel.textContent = "Presets:";
        presetWrap.appendChild(presetLabel);

        for (const preset of presets) {
          const pBtn = document.createElement("button");
          pBtn.type = "button";
          pBtn.className = "cradle-keybinds-preset-btn";
          pBtn.textContent = preset.label;
          pBtn.addEventListener("click", () => applyPreset(preset));
          presetWrap.appendChild(pBtn);
        }

        toolbarEl.appendChild(presetWrap);
      }

      if (actions.length > 6) {
        searchEl = document.createElement("input");
        searchEl.type = "search";
        searchEl.className = "cradle-keybinds-search";
        searchEl.placeholder = "Filter controls…";
        searchEl.setAttribute("aria-label", "Filter keyboard controls");
        searchEl.addEventListener("input", () => {
          filterQuery = searchEl.value || "";
          renderRows();
        });
        toolbarEl.appendChild(searchEl);
      }

      bodyEl = document.createElement("div");
      bodyEl.className = "cradle-keybinds-body";

      statusEl = document.createElement("p");
      statusEl.className = "cradle-keybinds-status";
      statusEl.setAttribute("role", "status");
      statusEl.setAttribute("aria-live", "polite");
      statusEl.textContent =
        "Changes save automatically and work regardless of Caps Lock.";

      const footer = document.createElement("div");
      footer.className = "cradle-keybinds-footer";

      resetBtnEl = document.createElement("button");
      resetBtnEl.type = "button";
      resetBtnEl.className = "cradle-keybinds-footer-btn";
      resetBtnEl.textContent = "Reset All to Defaults";
      resetBtnEl.addEventListener("click", () => {
        resetDefaults();
        setStatus("All controls reset to default keys.");
      });

      doneBtnEl = document.createElement("button");
      doneBtnEl.type = "button";
      doneBtnEl.className =
        "cradle-keybinds-footer-btn cradle-keybinds-footer-btn--primary";
      doneBtnEl.textContent = "Done";
      doneBtnEl.addEventListener("click", closeSettings);

      footer.appendChild(resetBtnEl);
      footer.appendChild(doneBtnEl);

      dialog.appendChild(header);
      dialog.appendChild(toolbarEl);
      dialog.appendChild(bodyEl);
      dialog.appendChild(statusEl);
      dialog.appendChild(footer);
      modalEl.appendChild(overlay);
      modalEl.appendChild(dialog);

      document.body.appendChild(modalEl);
    }

    function openSettings(triggerEl, focusActionId = null) {
      if (typeof document === "undefined") return;
      ensureModal();
      lastTriggerEl = triggerEl || document.activeElement;
      listeningActionId =
        typeof focusActionId === "string" &&
        actions.some(a => a.id === focusActionId)
          ? focusActionId
          : null;
      filterQuery = "";
      if (searchEl) searchEl.value = "";
      isModalOpen = true;
      renderRows();
      const customCount = countCustomBindings(bindings, actions);
      if (listeningActionId) {
        const target = actions.find(a => a.id === listeningActionId);
        setStatus(
          `Press any key (lowercase, uppercase, or Space) for "${target?.label || listeningActionId}" — Esc to cancel.`
        );
      } else {
        setStatus(
          customCount > 0
            ? `${customCount} custom control${customCount === 1 ? "" : "s"} active. Click any key to change.`
            : "Click any key button and press your preferred key (lower/upper/Space)."
        );
      }
      modalEl.hidden = false;
      closeBtnEl?.focus();
    }

    function closeSettings() {
      if (!modalEl) return;
      listeningActionId = null;
      isModalOpen = false;
      modalEl.hidden = true;
      if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
        lastTriggerEl.focus();
      }
    }

    function setBinding(actionId, newKey) {
      const outcome = resolveBindingChange(bindings, actionId, newKey, actions);
      if (!outcome.changed) return outcome;
      bindings = outcome.bindings;
      storage.write(bindings);
      renderRows();
      notifyChange({ actionId, swappedWith: outcome.swappedWith });
      return outcome;
    }

    function resetDefaults() {
      bindings = buildDefaultBindings(actions);
      listeningActionId = null;
      storage.write(bindings);
      renderRows();
      notifyChange({ reset: true });
    }

    function getBindings() {
      return { ...bindings };
    }

    function getKey(actionId) {
      return bindings[actionId] || "";
    }

    function getLabel(actionId) {
      return formatKeyLabel(getKey(actionId));
    }

    function handleKeydown(event) {
      if (!event) return null;

      // 1. Capture new keybinding when modal is in listening state
      if (isModalOpen && listeningActionId) {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          stopListening();
          setStatus("Rebind cancelled.");
          return null;
        }

        const candidate = normalizeKey(event);
        if (!candidate) return null;

        event.preventDefault();
        event.stopPropagation();

        if (candidate === "Space") {
          suppressSpaceKeyupUntil = Date.now() + 400;
        }

        const targetAction = actions.find(a => a.id === listeningActionId);
        const targetId = listeningActionId;
        listeningActionId = null;

        const outcome = setBinding(targetId, candidate);
        if (outcome.swappedWith) {
          setStatus(
            `Bound "${targetAction?.label || targetId}" to ${formatKeyLabel(candidate)} (swapped with "${outcome.swappedWith.label}").`
          );
        } else {
          setStatus(
            `Bound "${targetAction?.label || targetId}" to ${formatKeyLabel(candidate)}.`
          );
        }
        return null;
      }

      // 2. Escape closes the open settings modal; Tab traps focus inside dialog
      if (isModalOpen) {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          closeSettings();
          return null;
        }

        if (event.key === "Tab") {
          const focusables = getDialogFocusableElements();
          if (focusables.length === 0) {
            event.preventDefault();
            return null;
          }
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          const active =
            typeof document !== "undefined" ? document.activeElement : null;
          const insideDialog =
            dialogEl && typeof dialogEl.contains === "function"
              ? dialogEl.contains(active)
              : focusables.includes(active);

          if (event.shiftKey) {
            if (!insideDialog || active === first) {
              event.preventDefault();
              last.focus?.();
            }
          } else if (!insideDialog || active === last) {
            event.preventDefault();
            first.focus?.();
          }
        }
        return null;
      }

      // 3. Do not hijack browser/system shortcuts (Ctrl/Meta/Alt combos)
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return null;
      }

      if (options.ignoreRepeat && event.repeat) {
        return null;
      }

      // 4. Ignore editable inputs unless explicitly allowed
      if (!options.allowInInputs && isEditableElement(event.target)) {
        return null;
      }

      // 5. Optional custom guard
      if (
        typeof options.shouldIgnoreEvent === "function" &&
        options.shouldIgnoreEvent(event)
      ) {
        return null;
      }

      const activeScope =
        typeof options.getActiveScope === "function"
          ? options.getActiveScope(event)
          : null;

      const matchedAction = matchActionForEvent(
        event,
        bindings,
        actions,
        activeScope
      );

      if (matchedAction) {
        if (normalizeKey(event) === "Space") {
          suppressSpaceKeyupUntil = Date.now() + 400;
          if (
            typeof document !== "undefined" &&
            document.activeElement &&
            document.activeElement.tagName === "BUTTON" &&
            typeof document.activeElement.blur === "function"
          ) {
            document.activeElement.blur();
          }
        }
        if (typeof options.onAction === "function") {
          options.onAction(matchedAction, event);
        }
      }

      return matchedAction;
    }

    function handleKeyup(event) {
      if (
        event &&
        (event.key === " " || event.code === "Space") &&
        Date.now() <= suppressSpaceKeyupUntil
      ) {
        event.preventDefault();
        event.stopPropagation();
      }

      if (!event || isModalOpen) return;
      if (typeof options.onActionRelease !== "function") return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (!options.allowInInputs && isEditableElement(event.target)) return;
      if (
        typeof options.shouldIgnoreEvent === "function" &&
        options.shouldIgnoreEvent(event)
      ) {
        return;
      }

      const activeScope =
        typeof options.getActiveScope === "function"
          ? options.getActiveScope(event)
          : null;
      const matchedAction = matchActionForEvent(
        event,
        bindings,
        actions,
        activeScope
      );
      if (matchedAction) {
        options.onActionRelease(matchedAction, event);
      }
    }

    function bindButton(buttonEl) {
      if (!buttonEl || buttonEl.dataset?.cradleKeybindsBound === "true") {
        return buttonEl;
      }
      injectStyles();
      if (buttonEl.dataset) {
        buttonEl.dataset.cradleKeybindsBound = "true";
      }
      buttonEl.addEventListener("click", () => openSettings(buttonEl));
      triggerButtons.add(buttonEl);
      updateTriggerBadges();
      return buttonEl;
    }

    function createTriggerButton(buttonOpts = {}) {
      injectStyles();
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className =
        "cradle-keybinds-btn" +
        (buttonOpts.floating ? " cradle-keybinds-btn--floating" : "") +
        (buttonOpts.className ? ` ${buttonOpts.className}` : "");
      btn.title = "Customize keyboard controls (lower/upper/Space)";

      const labelSpan = document.createElement("span");
      labelSpan.textContent =
        buttonOpts.label || options.buttonLabel || "⚙️ Key Settings";

      const customCount = countCustomBindings(bindings, actions);
      const badge = document.createElement("span");
      badge.className = "cradle-keybinds-btn-badge";
      badge.textContent = String(customCount);
      badge.hidden = customCount === 0;

      btn.appendChild(labelSpan);
      btn.appendChild(badge);
      btn.setAttribute(
        "aria-label",
        buttonOpts.ariaLabel || `Keyboard controls settings for ${title}`
      );
      bindButton(btn);
      return btn;
    }

    if (typeof document !== "undefined") {
      if (options.mountButton) {
        const mountTarget =
          typeof options.mountButton === "string"
            ? document.querySelector(options.mountButton)
            : options.mountButton;
        if (mountTarget) {
          if (mountTarget.tagName === "BUTTON") {
            bindButton(mountTarget);
          } else {
            mountTarget.appendChild(
              createTriggerButton({ className: options.buttonClass || "" })
            );
          }
        } else if (options.fallbackFloating !== false) {
          document.body?.appendChild(createTriggerButton({ floating: true }));
        }
      } else if (options.autoMountFloating) {
        document.body?.appendChild(createTriggerButton({ floating: true }));
      }
    }

    let listenerAttached = false;
    function attachKeyListener() {
      if (
        listenerAttached ||
        typeof global.addEventListener !== "function" ||
        options.autoListen === false
      ) {
        return;
      }
      global.addEventListener("keydown", handleKeydown, true);
      global.addEventListener("keyup", handleKeyup, true);
      listenerAttached = true;
    }

    function destroy() {
      if (
        listenerAttached &&
        typeof global.removeEventListener === "function"
      ) {
        global.removeEventListener("keydown", handleKeydown, true);
        global.removeEventListener("keyup", handleKeyup, true);
        listenerAttached = false;
      }
      if (modalEl && modalEl.parentNode) {
        modalEl.parentNode.removeChild(modalEl);
        modalEl = null;
      }
    }

    if (typeof document !== "undefined") {
      attachKeyListener();
      ensureHud();
      syncButtonTitles();
    }

    function destroyWithHud() {
      if (hudEl && hudEl.parentNode) {
        hudEl.parentNode.removeChild(hudEl);
        hudEl = null;
      }
      dialogEl = null;
      destroy();
    }

    return {
      gameId,
      actions,
      getBindings,
      getKey,
      getLabel,
      setBinding,
      applyPreset,
      resetDefaults,
      openSettings,
      closeSettings,
      isOpen: () => isModalOpen,
      handleKeydown,
      handleKeyup,
      bindButton,
      createTriggerButton,
      destroy: destroyWithHud,
    };
  }

  /**
   * Declarative upgrade helper conforming to Cradle UI component contract.
   *
   * @param {ParentNode} [root]
   * @returns {number}
   */
  function upgradeAll(root) {
    if (typeof document === "undefined") return 0;
    const scope = root || document;
    injectStyles();
    const els = scope.querySelectorAll("[data-cradle-keybinds]");
    let count = 0;
    els.forEach(el => {
      if (el.dataset.cradleUpgraded === "true") return;
      el.dataset.cradleUpgraded = "true";
      count++;
    });
    return count;
  }

  const CradleKeybinds = {
    create: createController,
    createController,
    upgradeAll,
    normalizeKey,
    formatKeyLabel,
    normalizeActions,
    buildDefaultBindings,
    sanitizeBindings,
    findKeyConflict,
    resolveBindingChange,
    matchActionForEvent,
    countCustomBindings,
    isEditableElement,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = CradleKeybinds;
  }
  if (typeof window !== "undefined") {
    window.CradleKeybinds = CradleKeybinds;
  }
})(typeof window !== "undefined" ? window : globalThis);

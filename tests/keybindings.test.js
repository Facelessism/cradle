const test = require("node:test");
const assert = require("node:assert/strict");

const CradleKeybinds = require("../src/components/ui/Keybindings/Keybindings.js");

const SAMPLE_ACTIONS = [
  {
    id: "up",
    label: "Move Up",
    group: "Movement",
    scope: "single",
    defaultKey: "ArrowUp",
    defaultAliases: ["w"],
  },
  {
    id: "down",
    label: "Move Down",
    group: "Movement",
    scope: "single",
    defaultKey: "ArrowDown",
    defaultAliases: ["s"],
  },
  {
    id: "pause",
    label: "Pause / Resume",
    group: "Game",
    scope: "global",
    defaultKey: "Space",
  },
  {
    id: "p1Up",
    label: "Player 1 Up",
    group: "Player 1",
    scope: "duel",
    defaultKey: "w",
  },
];

test("normalizeKey normalizes KeyboardEvents, codes, and special keys", () => {
  assert.equal(CradleKeybinds.normalizeKey({ key: " " }), "Space");
  assert.equal(CradleKeybinds.normalizeKey({ code: "Space" }), "Space");
  assert.equal(CradleKeybinds.normalizeKey({ key: "W" }), "w");
  assert.equal(CradleKeybinds.normalizeKey({ code: "KeyW" }), "w");
  assert.equal(CradleKeybinds.normalizeKey({ code: "Digit5" }), "5");
  assert.equal(CradleKeybinds.normalizeKey({ key: "ArrowUp" }), "ArrowUp");
  assert.equal(CradleKeybinds.normalizeKey({ key: "Shift" }), "");
  assert.equal(CradleKeybinds.normalizeKey({ key: "Control" }), "");
  assert.equal(CradleKeybinds.normalizeKey({ key: "Alt" }), "");
  assert.equal(CradleKeybinds.normalizeKey(null), "");
});

test("formatKeyLabel formats arrows, letters, and special keys cleanly", () => {
  assert.equal(CradleKeybinds.formatKeyLabel("ArrowUp"), "↑");
  assert.equal(CradleKeybinds.formatKeyLabel("ArrowLeft"), "←");
  assert.equal(CradleKeybinds.formatKeyLabel("Space"), "␣ Space");
  assert.equal(CradleKeybinds.formatKeyLabel("w"), "W");
  assert.equal(CradleKeybinds.formatKeyLabel("Backspace"), "⌫ Backspace");
});

test("sanitizeBindings fills missing values and resolves overlapping collisions", () => {
  const sanitized = CradleKeybinds.sanitizeBindings(SAMPLE_ACTIONS, {
    up: "i",
    down: "i", // collides with up in "single" scope -> falls back to ArrowDown
    pause: "p",
  });

  assert.equal(sanitized.up, "i");
  assert.equal(sanitized.down, "ArrowDown");
  assert.equal(sanitized.pause, "p");
});

test("resolveBindingChange swaps conflicting keys in overlapping scopes", () => {
  const initial = CradleKeybinds.buildDefaultBindings(SAMPLE_ACTIONS);
  const result = CradleKeybinds.resolveBindingChange(
    initial,
    "up",
    "ArrowDown",
    SAMPLE_ACTIONS
  );

  assert.equal(result.changed, true);
  assert.equal(result.swappedWith.id, "down");
  assert.equal(result.bindings.up, "ArrowDown");
  assert.equal(result.bindings.down, "ArrowUp");
});

test("resolveBindingChange allows same key across non-overlapping scopes", () => {
  const initial = CradleKeybinds.buildDefaultBindings(SAMPLE_ACTIONS);
  // "single" and "duel" do not overlap, so binding single-player "up" to "w"
  // does not collide with duel "p1Up" ("w")
  const result = CradleKeybinds.resolveBindingChange(
    initial,
    "up",
    "w",
    SAMPLE_ACTIONS
  );

  assert.equal(result.changed, true);
  assert.equal(result.swappedWith, null);
  assert.equal(result.bindings.up, "w");
  assert.equal(result.bindings.p1Up, "w");
});

test("matchActionForEvent supports defaultAliases until overridden or claimed", () => {
  const defaults = CradleKeybinds.buildDefaultBindings(SAMPLE_ACTIONS);

  // Default primary and alias both work in "single" scope
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "ArrowUp" },
      defaults,
      SAMPLE_ACTIONS,
      "single"
    ),
    "up"
  );
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "w" },
      defaults,
      SAMPLE_ACTIONS,
      "single"
    ),
    "up"
  );

  // Once "down" explicitly claims "w", "w" must trigger "down", not "up" alias
  const rebound = CradleKeybinds.resolveBindingChange(
    defaults,
    "down",
    "w",
    SAMPLE_ACTIONS
  ).bindings;
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "w" },
      rebound,
      SAMPLE_ACTIONS,
      "single"
    ),
    "down"
  );

  // Once "up" is customized to "i", its old alias "w" no longer triggers "up"
  const customUp = CradleKeybinds.resolveBindingChange(
    defaults,
    "up",
    "i",
    SAMPLE_ACTIONS
  ).bindings;
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "w" },
      customUp,
      SAMPLE_ACTIONS,
      "single"
    ),
    null
  );
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "i" },
      customUp,
      SAMPLE_ACTIONS,
      "single"
    ),
    "up"
  );
});

test("createController manages persistence, rebinding, and reset without DOM", () => {
  const memory = new Map();
  global.localStorage = {
    getItem: k => (memory.has(k) ? memory.get(k) : null),
    setItem: (k, v) => memory.set(k, String(v)),
    removeItem: k => memory.delete(k),
  };

  try {
    const triggered = [];
    const controller = CradleKeybinds.create({
      gameId: "unit-test-game",
      title: "Unit Test Game",
      actions: SAMPLE_ACTIONS,
      getActiveScope: () => "single",
      onAction: actionId => triggered.push(actionId),
    });

    controller.setBinding("up", "k");
    assert.equal(controller.getKey("up"), "k");
    assert.equal(controller.getLabel("up"), "K");

    controller.handleKeydown({ key: "k", preventDefault() {} });
    assert.deepEqual(triggered, ["up"]);

    // Modifier combos and input fields are ignored
    controller.handleKeydown({
      key: "k",
      ctrlKey: true,
      preventDefault() {},
    });
    controller.handleKeydown({
      key: "k",
      target: { tagName: "INPUT" },
      preventDefault() {},
    });
    assert.deepEqual(triggered, ["up"]);

    // Persisted across new controller instance
    const reloaded = CradleKeybinds.create({
      gameId: "unit-test-game",
      actions: SAMPLE_ACTIONS,
    });
    assert.equal(reloaded.getKey("up"), "k");

    reloaded.resetDefaults();
    assert.equal(reloaded.getKey("up"), "ArrowUp");
  } finally {
    delete global.localStorage;
  }
});

test("all games under projects/games/ load CradleStorage and CradleKeybinds", () => {
  const fs = require("node:fs");
  const path = require("node:path");

  const gamesDir = path.resolve(__dirname, "../projects/games");
  const gameFolders = fs
    .readdirSync(gamesDir, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name)
    .sort();

  assert.ok(gameFolders.length > 0, "Expected at least one game");

  for (const slug of gameFolders) {
    const htmlPath = path.join(gamesDir, slug, "index.html");
    const html = fs.readFileSync(htmlPath, "utf8");
    assert.match(
      html,
      /src=["']\.\.\/\.\.\/\.\.\/src\/components\/ui\/storage\.js["']/,
      `${slug}/index.html must load shared storage.js`
    );
    assert.match(
      html,
      /src=["']\.\.\/\.\.\/\.\.\/src\/components\/ui\/Keybindings\/Keybindings\.js["']/,
      `${slug}/index.html must load shared Keybindings.js`
    );
  }
});

test("lowercase, uppercase, Shift+key, Numpad, and Space all match consistently", () => {
  const actions = [
    { id: "moveUp", label: "Up", defaultKey: "w" },
    { id: "fire", label: "Fire", defaultKey: "Space" },
    { id: "slot1", label: "Slot 1", defaultKey: "1" },
  ];
  const bindings = CradleKeybinds.buildDefaultBindings(actions);

  // Lowercase, uppercase (Caps Lock / Shift), and physical KeyW
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "w", code: "KeyW" },
      bindings,
      actions
    ),
    "moveUp"
  );
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "W", code: "KeyW" },
      bindings,
      actions
    ),
    "moveUp"
  );
  // Non-Latin layout fallback via code
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "ц", code: "KeyW" },
      bindings,
      actions
    ),
    "moveUp"
  );

  // Spacebar variants
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: " ", code: "Space" },
      bindings,
      actions
    ),
    "fire"
  );
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "Spacebar", code: "Space" },
      bindings,
      actions
    ),
    "fire"
  );

  // Digit with Shift or Numpad
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "!", code: "Digit1" },
      bindings,
      actions
    ),
    "slot1"
  );
  assert.equal(
    CradleKeybinds.matchActionForEvent(
      { key: "1", code: "Numpad1" },
      bindings,
      actions
    ),
    "slot1"
  );
});

test("applyPreset updates directional controls and countCustomBindings tracks overrides", () => {
  const actions = [
    { id: "up", label: "Up", defaultKey: "ArrowUp" },
    { id: "down", label: "Down", defaultKey: "ArrowDown" },
    { id: "pause", label: "Pause", defaultKey: "Space" },
  ];
  const controller = CradleKeybinds.create({
    gameId: "preset-test-game",
    actions,
  });
  controller.resetDefaults();
  assert.equal(
    CradleKeybinds.countCustomBindings(controller.getBindings(), actions),
    0
  );

  controller.applyPreset({
    label: "WASD",
    bindings: { up: "w", down: "s" },
  });
  assert.equal(controller.getKey("up"), "w");
  assert.equal(controller.getKey("down"), "s");
  assert.equal(controller.getKey("pause"), "Space");
  assert.equal(
    CradleKeybinds.countCustomBindings(controller.getBindings(), actions),
    2
  );

  controller.resetDefaults();
});

test("all playable instruments and typing-speed-test load CradleStorage and CradleKeybinds", () => {
  const fs = require("node:fs");
  const path = require("node:path");

  const targets = [
    path.resolve(__dirname, "../projects/instruments/guitar"),
    path.resolve(__dirname, "../projects/instruments/guzheng"),
    path.resolve(__dirname, "../projects/instruments/percussion"),
    path.resolve(__dirname, "../projects/instruments/piano"),
    path.resolve(__dirname, "../projects/instruments/violin"),
    path.resolve(__dirname, "../projects/misc/typing-speed-test"),
  ];

  for (const dir of targets) {
    const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    assert.match(
      html,
      /src=["']\.\.\/\.\.\/\.\.\/src\/components\/ui\/storage\.js["']/,
      `${dir} must load shared storage.js`
    );
    assert.match(
      html,
      /src=["']\.\.\/\.\.\/\.\.\/src\/components\/ui\/Keybindings\/Keybindings\.js["']/,
      `${dir} must load shared Keybindings.js`
    );
  }
});

test("handleKeyup fires onActionRelease and ignoreRepeat skips held key repeats", () => {
  const events = [];
  const controller = CradleKeybinds.create({
    gameId: "instrument-release-test",
    ignoreRepeat: true,
    actions: [{ id: "noteC4", label: "Play C4", defaultKey: "a" }],
    onAction: id => events.push(`down:${id}`),
    onActionRelease: id => events.push(`up:${id}`),
  });

  controller.handleKeydown({ key: "a", repeat: false, preventDefault() {} });
  controller.handleKeydown({ key: "a", repeat: true, preventDefault() {} });
  controller.handleKeyup({ key: "A", preventDefault() {} });

  assert.deepEqual(events, ["down:noteC4", "up:noteC4"]);
});

test("DOM modal lifecycle: open, focus trap (Tab/Shift+Tab), live capture, conflict swap, Esc cancel/close, and buttonTitles", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");

  const keybindingsCode = fs.readFileSync(
    path.resolve(__dirname, "../src/components/ui/Keybindings/Keybindings.js"),
    "utf8"
  );

  function createMockDom() {
    const doc = {
      head: null,
      body: null,
      activeElement: null,
      listeners: new Map(),
      createElement(tag) {
        return makeEl(tag);
      },
      getElementById(id) {
        return (
          findFirst(doc.head, el => el.id === id) ||
          findFirst(doc.body, el => el.id === id)
        );
      },
      querySelector(sel) {
        if (sel.startsWith("#")) {
          const id = sel.slice(1);
          return findFirst(doc.body, el => el.id === id);
        }
        return null;
      },
      querySelectorAll() {
        return [];
      },
      addEventListener(type, fn) {
        if (!doc.listeners.has(type)) doc.listeners.set(type, []);
        doc.listeners.get(type).push(fn);
      },
      dispatchEvent() {
        return true;
      },
    };

    function matchesSelector(el, sel) {
      return sel.split(",").some(part => {
        const s = part.trim();
        if (s.startsWith("button"))
          return el.tagName === "BUTTON" && !el.disabled;
        if (s.startsWith("input"))
          return el.tagName === "INPUT" && !el.disabled;
        if (s.startsWith("[tabindex]")) {
          const ti = el.attributes.get("tabindex");
          return ti !== undefined && ti !== "-1";
        }
        return false;
      });
    }

    function findFirst(root, pred) {
      if (!root) return null;
      if (pred(root)) return root;
      for (const child of root.children) {
        const hit = findFirst(child, pred);
        if (hit) return hit;
      }
      return null;
    }

    function collectAll(root, pred, acc = []) {
      if (!root) return acc;
      for (const child of root.children) {
        if (pred(child)) acc.push(child);
        collectAll(child, pred, acc);
      }
      return acc;
    }

    function makeEl(tag) {
      const el = {
        tagName: tag.toUpperCase(),
        id: "",
        className: "",
        textContent: "",
        title: "",
        type: "",
        value: "",
        placeholder: "",
        hidden: false,
        disabled: false,
        dataset: {},
        attributes: new Map(),
        children: [],
        parentNode: null,
        listeners: new Map(),
        setAttribute(k, v) {
          this.attributes.set(k, String(v));
        },
        getAttribute(k) {
          return this.attributes.has(k) ? this.attributes.get(k) : null;
        },
        appendChild(child) {
          child.parentNode = this;
          this.children.push(child);
          return child;
        },
        removeChild(child) {
          this.children = this.children.filter(c => c !== child);
          child.parentNode = null;
          return child;
        },
        addEventListener(type, fn) {
          if (!this.listeners.has(type)) this.listeners.set(type, []);
          this.listeners.get(type).push(fn);
        },
        click() {
          for (const fn of this.listeners.get("click") || []) {
            fn({ target: this, preventDefault() {} });
          }
        },
        focus() {
          doc.activeElement = this;
        },
        blur() {
          if (doc.activeElement === this) doc.activeElement = doc.body;
        },
        contains(target) {
          return Boolean(findFirst(this, node => node === target));
        },
        closest(sel) {
          let cur = this;
          while (cur) {
            if (sel === "[hidden]" && cur.hidden) return cur;
            cur = cur.parentNode;
          }
          return null;
        },
        querySelector(sel) {
          if (sel.startsWith(".")) {
            const cls = sel.slice(1);
            return findFirst(this, node =>
              node.className.split(/\s+/).includes(cls)
            );
          }
          return null;
        },
        querySelectorAll(sel) {
          return collectAll(this, node => matchesSelector(node, sel));
        },
        set innerHTML(val) {
          if (val === "") this.children = [];
        },
        get innerHTML() {
          return "";
        },
      };
      return el;
    }

    doc.head = makeEl("head");
    doc.body = makeEl("body");
    doc.activeElement = doc.body;
    return { doc, makeEl };
  }

  const { doc, makeEl } = createMockDom();
  const mountContainer = makeEl("div");
  mountContainer.id = "controlsBar";
  const undoBtn = makeEl("button");
  undoBtn.id = "undoBtn";
  doc.body.appendChild(mountContainer);
  doc.body.appendChild(undoBtn);

  const memory = new Map();
  const sandbox = {
    document: doc,
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail || {};
      }
    },
    localStorage: {
      getItem: k => (memory.has(k) ? memory.get(k) : null),
      setItem: (k, v) => memory.set(k, String(v)),
      removeItem: k => memory.delete(k),
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    console,
    Date,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    JSON,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(keybindingsCode, sandbox);

  const controller = sandbox.window.CradleKeybinds.create({
    gameId: "dom-modal-test",
    title: "DOM Modal Test",
    mountButton: "#controlsBar",
    buttonTitles: {
      undo: { element: undoBtn, label: "Undo move" },
    },
    actions: [
      { id: "up", label: "Move Up", group: "Moves", defaultKey: "ArrowUp" },
      {
        id: "down",
        label: "Move Down",
        group: "Moves",
        defaultKey: "ArrowDown",
      },
      { id: "undo", label: "Undo Move", group: "Actions", defaultKey: "z" },
    ],
  });

  // 1. Dynamic button title initialized
  assert.equal(undoBtn.title, "Undo move (Z)");

  // 2. Clicking trigger opens modal & focuses close button
  const triggerBtn = mountContainer.children[0];
  triggerBtn.click();
  assert.equal(controller.isOpen(), true);
  assert.equal(doc.activeElement.className, "cradle-keybinds-close");

  // 3. Focus trapping: Shift+Tab on first wraps to Done button; Tab on Done wraps to Close button
  const modal = doc.body.children.find(
    c => c.className === "cradle-keybinds-modal"
  );
  const dialog = modal.children[1];
  const focusables = dialog
    .querySelectorAll("button:not([disabled]), input:not([disabled])")
    .filter(el => !el.hidden && !el.closest("[hidden]"));
  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  first.focus();
  let prevented = false;
  controller.handleKeydown({
    key: "Tab",
    shiftKey: true,
    preventDefault() {
      prevented = true;
    },
    stopPropagation() {},
  });
  assert.equal(prevented, true);
  assert.equal(doc.activeElement, last);

  prevented = false;
  controller.handleKeydown({
    key: "Tab",
    shiftKey: false,
    preventDefault() {
      prevented = true;
    },
    stopPropagation() {},
  });
  assert.equal(prevented, true);
  assert.equal(doc.activeElement, first);

  // 4. Live capture + Esc cancel leaves binding unchanged
  const keyButtons = dialog
    .querySelectorAll("button:not([disabled])")
    .filter(b => b.className.includes("cradle-keybinds-key-btn"));
  keyButtons[0].click(); // listen on Move Up
  controller.handleKeydown({
    key: "Escape",
    preventDefault() {},
    stopPropagation() {},
  });
  assert.equal(controller.isOpen(), true);
  assert.equal(controller.getKey("up"), "ArrowUp");

  // 5. Live capture + conflict swap status + dynamic title update
  keyButtons[0].click(); // listen on Move Up
  controller.handleKeydown({
    key: "z",
    preventDefault() {},
    stopPropagation() {},
  });
  assert.equal(controller.getKey("up"), "z");
  assert.equal(controller.getKey("undo"), "ArrowUp");
  assert.equal(undoBtn.title, "Undo move (↑)");
  const statusEl = modal.querySelector(".cradle-keybinds-status");
  assert.match(statusEl.textContent, /swapped with "Undo Move"/);

  // 6. Esc when not listening closes modal and restores focus to trigger
  controller.handleKeydown({
    key: "Escape",
    preventDefault() {},
    stopPropagation() {},
  });
  assert.equal(controller.isOpen(), false);
  assert.equal(doc.activeElement, triggerBtn);
});

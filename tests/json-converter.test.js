const test = require("node:test");
const assert = require("node:assert/strict");

const {
  parseJSON,
  toYaml,
  toCsv,
  toXml,
  formatJSON,
  minifyJSON,
  highlightJSON,
} = require("../projects/dev-tools/json-converter/logic");

/* ------------------------------------------------------------------ */
/* parseJSON                                                          */
/* ------------------------------------------------------------------ */

test("parseJSON accepts valid JSON", () => {
  const result = parseJSON('{"a":1}');

  assert.equal(result.valid, true);
  assert.deepEqual(result.value, { a: 1 });
});

test("parseJSON returns error for invalid JSON", () => {
  const result = parseJSON("{invalid}");

  assert.equal(result.valid, false);
  assert.ok(result.error.message);
  assert.ok(typeof result.error.line === "number");
  assert.ok(typeof result.error.column === "number");
});

test("parseJSON reports a line number >= 1", () => {
  const result = parseJSON('{\n  "a": }');

  assert.equal(result.valid, false);
  assert.ok(result.error.line >= 1);
  assert.ok(result.error.column >= 1);
  assert.ok(result.error.message.length > 0);
});

test("parseJSON handles empty object", () => {
  const result = parseJSON("{}");

  assert.equal(result.valid, true);
  assert.deepEqual(result.value, {});
});

test("parseJSON handles array root", () => {
  const result = parseJSON("[1,2,3]");

  assert.equal(result.valid, true);
  assert.deepEqual(result.value, [1, 2, 3]);
});

/* ------------------------------------------------------------------ */
/* toYaml                                                             */
/* ------------------------------------------------------------------ */

test("toYaml serialises a simple object", () => {
  const yaml = toYaml({ name: "Alice", age: 30 }).trimStart();

  assert.match(yaml, /name:/);
  assert.match(yaml, /Alice/);
  assert.match(yaml, /age:/);
  assert.match(yaml, /30/);
});

test("toYaml handles nested objects", () => {
  const yaml = toYaml({ a: { b: { c: 1 } } }).trimStart();

  assert.match(yaml, /a:/);
  assert.match(yaml, /  b:/);
  assert.match(yaml, /    c: 1/);
});

test("toYaml serialises arrays", () => {
  const yaml = toYaml({ items: [1, 2, 3] }).trimStart();

  assert.match(yaml, /items:/);
  assert.match(yaml, /- 1/);
  assert.match(yaml, /- 2/);
  assert.match(yaml, /- 3/);
});

test("toYaml handles empty array", () => {
  const yaml = toYaml([]);

  assert.equal(yaml.trim(), "[]");
});

test("toYaml handles empty object", () => {
  const yaml = toYaml({});

  assert.equal(yaml.trim(), "{}");
});

test("toYaml handles null and boolean", () => {
  const yaml = toYaml({
    a: null,
    b: true,
    c: false,
  }).trimStart();

  assert.match(yaml, /a: ~/);
  assert.match(yaml, /b: true/);
  assert.match(yaml, /c: false/);
});

test("toYaml quotes strings with special characters", () => {
  const yaml = toYaml({
    msg: "hello: world",
  }).trimStart();

  assert.match(yaml, /'/);
});

test("toYaml round-trips expected structure", () => {
  const obj = {
    name: "Bob",
    scores: [9, 8, 7],
    active: true,
  };

  const yaml = toYaml(obj).trimStart();

  assert.ok(yaml.includes("name:"));
  assert.ok(yaml.includes("Bob"));
  assert.ok(yaml.includes("scores:"));
  assert.ok(yaml.includes("active: true"));
});

/* ------------------------------------------------------------------ */
/* toCsv                                                              */
/* ------------------------------------------------------------------ */

test("toCsv serialises an array of simple objects", () => {
  const csv = toCsv([
    { a: 1, b: 2 },
    { a: 3, b: 4 },
  ]);

  const lines = csv.split("\n");

  assert.equal(lines[0], "a,b");
  assert.equal(lines[1], "1,2");
  assert.equal(lines[2], "3,4");
});

test("toCsv handles nested keys with dot notation", () => {
  const csv = toCsv([
    {
      user: {
        name: "Alice",
      },
    },
  ]);

  assert.match(csv, /user\.name/);
  assert.match(csv, /Alice/);
});

test("toCsv escapes commas and quotes", () => {
  const csv = toCsv([
    {
      text: "hello, world",
    },
  ]);

  assert.match(csv, /"hello, world"/);
});

test("toCsv handles single object input", () => {
  const csv = toCsv({
    name: "Alice",
    age: 30,
  });

  assert.match(csv, /name,age/);
  assert.match(csv, /Alice,30/);
});

test("toCsv handles empty array", () => {
  const csv = toCsv([]);

  assert.equal(csv, "");
});

test("toCsv handles null/undefined", () => {
  assert.equal(toCsv(null), "");
  assert.equal(toCsv(undefined), "");
});

/* ------------------------------------------------------------------ */
/* toXml                                                              */
/* ------------------------------------------------------------------ */

test("toXml wraps content in root element", () => {
  const xml = toXml({
    name: "Alice",
  });

  assert.match(xml, /<root>/);
  assert.match(xml, /<\/root>/);
  assert.match(xml, /<name>/);
  assert.match(xml, /Alice/);
});

test("toXml handles nested objects", () => {
  const xml = toXml({
    a: {
      b: 1,
    },
  });

  assert.match(xml, /<a>/);
  assert.match(xml, /<b>1<\/b>/);
  assert.match(xml, /<\/a>/);
});

test("toXml serialises arrays as repeated elements", () => {
  const xml = toXml({
    items: [1, 2, 3],
  });

  // Plural "items" becomes singular "item" for children.
  const matches = xml.match(/<item>/g);

  assert.equal(matches ? matches.length : 0, 3);
});

test("toXml escapes special characters", () => {
  const xml = toXml({
    text: "a < b & c > d",
  });

  assert.match(xml, /a &lt; b &amp; c &gt; d/);
});

test("toXml handles empty values", () => {
  const xml = toXml({
    x: null,
    y: [],
  });

  assert.match(xml, /<x\/>/);
  assert.match(xml, /<y\/>/);
});

test("toXml accepts custom root name", () => {
  const xml = toXml(
    {
      a: 1,
    },
    "custom"
  );

  assert.match(xml, /<custom>/);
  assert.match(xml, /<\/custom>/);
});

/* ------------------------------------------------------------------ */
/* formatJSON / minifyJSON                                             */
/* ------------------------------------------------------------------ */

test("formatJSON pretty-prints valid JSON", () => {
  const formatted = formatJSON('{"a":1,"b":2}');

  assert.ok(formatted.includes("\n"));
  assert.ok(formatted.includes("  "));
});

test("formatJSON returns input unchanged on invalid JSON", () => {
  const input = "{bad}";

  assert.equal(formatJSON(input), input);
});

test("minifyJSON removes whitespace", () => {
  const minified = minifyJSON('{  "a" : 1  }');

  assert.equal(minified, '{"a":1}');
});

test("minifyJSON returns input unchanged on invalid JSON", () => {
  const input = "{bad}";

  assert.equal(minifyJSON(input), input);
});

/* ------------------------------------------------------------------ */
/* Round-trip / edge cases                                             */
/* ------------------------------------------------------------------ */

test("array of mixed objects collects all keys for CSV", () => {
  const csv = toCsv([{ a: 1 }, { b: 2 }]);

  assert.match(csv, /a,b/);
  assert.match(csv, /1,/);
  assert.match(csv, /,2/);
});

test("deep nesting in YAML produces correct indentation", () => {
  const yaml = toYaml({
    lvl1: {
      lvl2: {
        lvl3: "deep",
      },
    },
  }).trimStart();

  assert.match(yaml, /lvl1:/);
  assert.match(yaml, /  lvl2:/);
  assert.match(yaml, /    lvl3: deep/);
});

test("array of numbers in YAML", () => {
  const yaml = toYaml({
    nums: [10, 20, 30],
  }).trimStart();

  assert.match(yaml, /- 10/);
  assert.match(yaml, /- 20/);
  assert.match(yaml, /- 30/);
});

test("toXml sanitizes element names with invalid characters", () => {
  const xml = toXml({ "my element": 123 });
  assert.match(xml, /<my_element>/);
});

/* ------------------------------------------------------------------ */
/* Fuzz Testing                                                       */
/* ------------------------------------------------------------------ */

test("fuzz testing: parseJSON handles malformed, randomized, and adversarial syntax", () => {
  const malformedInputs = [
    "{",
    "}",
    "[",
    "]",
    "{a: 1}",
    "{'a': 1}",
    '{"a": 1,}',
    '{"a": [1, 2,]}',
    '{"a": undefined}',
    '{"a": NaN}',
    '{"a": Infinity}',
    '{"a": "unclosed string}',
    '{"a": "\\u123"}',
    '{"a": "\\c"}',
    "null 123",
    "",
    "   ",
    null,
    undefined,
    12345,
    {},
    [],
  ];

  for (const input of malformedInputs) {
    const res = parseJSON(input);
    assert.equal(res.valid, false);
    assert.ok(res.error);
    assert.ok(
      typeof res.error.message === "string" && res.error.message.length > 0
    );
    assert.ok(res.error.line >= 1);
    assert.ok(res.error.column >= 1);
  }
});

test("fuzz testing: toYaml, toCsv, and toXml handle deeply nested, circular, and exotic shapes", () => {
  const circular = { id: 1 };
  circular.self = circular;

  let nested = { depth: 0 };
  let curr = nested;
  for (let i = 1; i <= 50; i++) {
    curr.next = { depth: i };
    curr = curr.next;
  }

  const adversarial = [
    circular,
    nested,
    { "": "", "   ": " ", ":": ":", "-": "-", "\n": "\r\n" },
    null,
    undefined,
    true,
    false,
    123,
    [],
    {},
  ];

  for (const obj of adversarial) {
    assert.ok(typeof toYaml(obj) === "string");
    assert.ok(typeof toCsv(obj) === "string");
    assert.ok(typeof toXml(obj, "item") === "string");
  }
});

/* ------------------------------------------------------------------ */
/* Unicode surrogate pairs, emoji, and supplementary plane characters */
/* ------------------------------------------------------------------ */

test("parseJSON correctly preserves escaped surrogate pairs and raw emoji", () => {
  // Escaped surrogate pairs
  const jsonWithSurrogates =
    '{"emoji":"\\uD83D\\uDE00","party":"\\uD83C\\uDF89","astral":"\\uD842\\uDFB7"}';
  const parsed = parseJSON(jsonWithSurrogates);

  assert.equal(parsed.valid, true);
  assert.equal(parsed.value.emoji, "😀");
  assert.equal(parsed.value.party, "🎉");
  assert.equal(parsed.value.astral, "𠮷");

  // Raw emoji in JSON
  const jsonWithRawEmoji = '{"family":"👨‍👩‍👧‍👦","modifier":"👍🏽","flag":"🏳️‍🌈"}';
  const parsedRaw = parseJSON(jsonWithRawEmoji);
  assert.equal(parsedRaw.valid, true);
  assert.equal(parsedRaw.value.family, "👨‍👩‍👧‍👦");
  assert.equal(parsedRaw.value.modifier, "👍🏽");
  assert.equal(parsedRaw.value.flag, "🏳️‍🌈");
});

test("formatJSON and minifyJSON preserve surrogate pairs and emoji", () => {
  const json = '{"icon":"\\uD83D\\uDE00","greeting":"Hello 🌍"}';

  const formatted = formatJSON(json, 2);
  assert.match(formatted, /"icon": "😀"/);
  assert.match(formatted, /"greeting": "Hello 🌍"/);

  const minified = minifyJSON(formatted);
  assert.equal(minified, '{"icon":"😀","greeting":"Hello 🌍"}');
});

test("toYaml preserves surrogate pairs, emoji, and supplementary plane characters", () => {
  const data = {
    title: "Unicode Test 😀",
    astral: "𠮷",
    complex: ["🎉", "👨‍👩‍👧‍👦", "𝄞"],
  };

  const yaml = toYaml(data);
  assert.match(yaml, /title:.*Unicode Test 😀/);
  assert.match(yaml, /astral:.*𠮷/);
  assert.match(yaml, /- 🎉/);
  assert.match(yaml, /- 👨‍👩‍👧‍👦/);
  assert.match(yaml, /- 𝄞/);
});

test("toCsv preserves emoji and supplementary characters in cell values", () => {
  const rows = [
    { id: 1, name: "Alice 😀", tag: "𠮷" },
    { id: 2, name: "Bob 🎉", tag: "𝄞" },
  ];

  const csv = toCsv(rows);
  assert.match(csv, /Alice 😀/);
  assert.match(csv, /Bob 🎉/);
  assert.match(csv, /𠮷/);
  assert.match(csv, /𝄞/);
});

test("toXml preserves emoji and supplementary characters in element content", () => {
  const data = {
    message: "Hello 😀",
    ideograph: "𠮷",
    note: "Special symbol: 𝄞",
  };

  const xml = toXml(data, "root");
  assert.match(xml, /<message>Hello 😀<\/message>/);
  assert.match(xml, /<ideograph>𠮷<\/ideograph>/);
  assert.match(xml, /<note>Special symbol: 𝄞<\/note>/);
});

test("highlightJSON safely processes strings and keys with surrogate pairs and emoji", () => {
  const json = '{"emoji": "😀", "surrogate": "\\uD83D\\uDE00", "astral": "𠮷"}';
  const html = highlightJSON(json);

  assert.ok(typeof html === "string");
  assert.ok(html.includes("😀"));
  assert.ok(html.includes("𠮷"));
  assert.ok(html.includes("hl-string"));
});

/* ------------------------------------------------------------------ */
/* Cycle detection: shared references vs real cycles (#1166)          */
/* ------------------------------------------------------------------ */

test("shared references are not reported as circular", () => {
  const shared = { x: 1 };
  const data = { a: shared, b: shared };

  assert.ok(!toYaml(data).includes("[Circular"));
  assert.ok(!toCsv([data]).includes("[Circular"));
  assert.ok(!toXml(data, "root").includes("[Circular"));
});

test("deep DAG shared references across branches are preserved without false circular detection", () => {
  const leaf = { val: 42 };
  const mid1 = { leaf };
  const mid2 = { leaf };
  const root = { mid1, mid2 };

  assert.ok(!toYaml(root).includes("[Circular"));
  assert.ok(!toCsv([root]).includes("[Circular"));
  assert.ok(!toXml(root, "root").includes("[Circular"));

  const csv = toCsv([root]);
  assert.match(csv, /mid1\.leaf\.val/);
  assert.match(csv, /mid2\.leaf\.val/);
});

test("real cycles are still reported as circular", () => {
  const loop = { name: "a" };
  loop.self = loop;

  assert.ok(toYaml(loop).includes("[Circular"));
  assert.ok(toCsv([loop]).includes("[Circular"));
  assert.ok(toXml(loop, "root").includes("[Circular"));
});

test("multi-hop circular cycles are reported as circular", () => {
  const first = { name: "first" };
  const second = { name: "second", ref: first };
  first.next = second;

  assert.ok(toYaml(first).includes("[Circular"));
  assert.ok(toCsv([first]).includes("[Circular"));
  assert.ok(toXml(first, "root").includes("[Circular"));
});

test("circular arrays do not cause call stack overflow and are safely detected", () => {
  const arr = [];
  arr.push(arr);

  assert.doesNotThrow(() => toYaml(arr));
  assert.doesNotThrow(() => toCsv(arr));
  assert.doesNotThrow(() => toCsv([arr]));
  assert.doesNotThrow(() => toXml(arr, "root"));

  assert.ok(toYaml(arr).includes("[Circular"));
  assert.ok(toCsv([arr]).includes("[Circular"));
  assert.ok(toXml(arr, "root").includes("[Circular"));
});

/* ------------------------------------------------------------------ */
/* Empty structures handling in CSV, YAML, and XML                    */
/* ------------------------------------------------------------------ */

test("toCsv handles empty root object without generating value column", () => {
  assert.equal(toCsv({}), "");
});

test("toCsv handles array of empty objects without generating value column", () => {
  assert.equal(toCsv([{}]), "");
  assert.equal(toCsv([{}, {}]), "");
  assert.equal(toCsv([[]]), "");
});

test("toCsv handles array with mixed empty and non-empty objects without spurious value column", () => {
  const csv = toCsv([{ a: 1 }, {}]);
  const lines = csv.split("\n");

  assert.equal(lines[0], "a");
  assert.equal(lines[1], "1");
  assert.equal(lines[2], "");
  assert.ok(!csv.includes("value"));
});

test("toCsv handles nested empty objects and arrays in fields", () => {
  const csv = toCsv({ a: {}, b: [] });
  const lines = csv.split("\n");

  assert.equal(lines[0], "a,b");
  assert.equal(lines[1], ",");
});

test("toYaml formats array of objects cleanly without leading newline on first property", () => {
  const yaml = toYaml([{ a: 1 }]).trimStart();
  assert.equal(yaml, "- a: 1");

  const multiKeyYaml = toYaml([{ a: 1, b: 2 }]).trimStart();
  assert.equal(multiKeyYaml, "- a: 1\n  b: 2");
});

test("toYaml formats arrays of empty objects and arrays", () => {
  const yaml = toYaml([{}, {}]).trimStart();
  assert.equal(yaml, "- {}\n- {}");

  const yamlWithNested = toYaml([{ a: {} }, { b: [] }]).trimStart();
  assert.equal(yamlWithNested, "- a: {}\n- b: []");
});

test("toXml formats empty root and nested objects/arrays as self-closing tags", () => {
  assert.equal(toXml({}).trim(), "<root/>");
  assert.equal(toXml([]).trim(), "<root/>");

  const xmlNested = toXml({ a: {}, b: [] }, "root");
  assert.match(xmlNested, /<a\/>/);
  assert.match(xmlNested, /<b\/>/);
});

test("toYaml keeps line breaks in strings", () => {
  assert.equal(
    toYaml({ address: "San Francisco\nCA" }).trimStart(),
    'address: "San Francisco\\nCA"'
  );
});

test("toYaml quotes strings that look like other types", () => {
  for (const value of ["True", "NULL", "1e5", "007", "0x1F", ".inf", "Yes"]) {
    assert.equal(toYaml({ a: value }).trimStart(), `a: '${value}'`);
  }
});

test("toCsv escapes headers", () => {
  assert.equal(
    toCsv([{ "name, first": "Bob", age: 20 }]),
    '"name, first",age\nBob,20'
  );
  assert.equal(toCsv({ "a,b": 1 }), '"a,b"\n1');
});

test("toXml names array items with the singular of the key", () => {
  const cases = {
    users: "user",
    status: "status",
    statuses: "status",
    hobbies: "hobby",
    addresses: "address",
    movies: "movie",
  };

  for (const [key, item] of Object.entries(cases)) {
    assert.match(toXml({ [key]: ["x"] }), new RegExp(`<${item}>x</${item}>`));
  }
});

test("toCsv writes array values instead of [Circular]", () => {
  assert.equal(
    toCsv([{ name: "Alice", hobbies: ["reading", "cycling"] }]),
    'name,hobbies\nAlice,"reading,cycling"'
  );
});

test("toCsv writes objects inside arrays as JSON", () => {
  assert.equal(toCsv([{ h: [{ x: 1 }] }]), 'h\n"{""x"":1}"');
});

test("toCsv still labels a self-referencing array", () => {
  const list = [];
  list.push(list);

  assert.equal(toCsv({ list }), "list\n[Circular]");
});

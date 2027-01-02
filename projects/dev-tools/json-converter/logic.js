/**
 * JSON Converter — Core Logic
 *
 * Pure functions for JSON parsing, validation, and conversion
 * to YAML, CSV, and XML formats. Zero external dependencies.
 */

/* ------------------------------------------------------------------ */
/* JSON Parsing & Validation                                          */
/* ------------------------------------------------------------------ */

const MAX_CONVERTER_DEPTH = 64;

/**
 * Parse JSON text and return a result object.
 *
 * On success:
 *   { valid: true, value: <parsed> }
 *
 * On error:
 *   { valid: false, error: { message, line, column } }
 */
function parseJSON(text) {
  if (typeof text !== "string") {
    return {
      valid: false,
      error: {
        message: "JSON input must be a string",
        line: 1,
        column: 1,
      },
    };
  }

  try {
    const value = JSON.parse(text);

    return {
      valid: true,
      value,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    let line = 1;
    let column = 1;

    // Modern Node.js format:
    // "... at position N (line M column K)"
    const modernMatch = message.match(/\(line\s+(\d+)\s+column\s+(\d+)\)/);

    if (modernMatch) {
      line = Number.parseInt(modernMatch[1], 10);
      column = Number.parseInt(modernMatch[2], 10);
    } else {
      // Older Node.js format:
      // "... at position N"
      const positionMatch = message.match(/position\s+(\d+)/);

      if (positionMatch) {
        const position = Number.parseInt(positionMatch[1], 10);
        const beforeError = text.slice(0, position);
        const lines = beforeError.split("\n");

        line = lines.length;
        column = Array.from(lines[lines.length - 1]).length + 1;
      }
    }

    // Remove engine-specific information from the error message.
    let cleanMessage = message
      .replace(/^JSON\.parse:\s*/i, "")
      .replace(/,\s*".*"\s+is not valid JSON\s*$/, "")
      .replace(/\s*\(line\s+\d+\s+column\s+\d+\)\s*$/, "")
      .replace(/\s+position\s+\d+.*$/, "")
      .trim();

    if (!cleanMessage || cleanMessage === "is not valid JSON") {
      cleanMessage = "Invalid JSON";
    }

    return {
      valid: false,
      error: {
        message: cleanMessage,
        line,
        column,
      },
    };
  }
}

/* ------------------------------------------------------------------ */
/* JSON → YAML                                                        */
/* ------------------------------------------------------------------ */

function needsYamlQuote(str) {
  return (
    str === "" ||
    // Words YAML may read as null or boolean, in any letter case.
    /^(~|null|true|false|yes|no|on|off|y|n)$/i.test(str) ||
    // Decimal and exponent numbers, such as 007, +5, .5 or 1e5.
    /^[+-]?(\d[\d_]*(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(str) ||
    // Hex, octal, binary, infinity and not-a-number.
    /^[+-]?(0x[\da-f_]+|0o[0-7_]+|0b[01_]+|\.inf|\.nan)$/i.test(str) ||
    /[:\-#\[\]{},"'!&*?|>%@`\x00-\x1f]/.test(str) ||
    /^\s|\s$/.test(str)
  );
}

function quoteYaml(str) {
  if (!needsYamlQuote(str)) {
    return str;
  }

  // Single quotes cannot keep line breaks or control characters.
  if (!str.includes("'") && !/[\x00-\x1f]/.test(str)) {
    return `'${str}'`;
  }

  // JSON-style double quotes escape them.
  return JSON.stringify(str);
}

/**
 * Serialize a JavaScript value to YAML.
 */
function toYaml(
  obj,
  indent = 0,
  depth = 0,
  maxDepth = MAX_CONVERTER_DEPTH,
  seen = new Set()
) {
  const pad = "  ".repeat(indent);

  if (depth > maxDepth) {
    return "[Depth limit exceeded]";
  }

  if (obj === null || obj === undefined) {
    return "~";
  }

  if (typeof obj === "boolean") {
    return obj ? "true" : "false";
  }

  if (typeof obj === "number") {
    return Number.isFinite(obj) ? String(obj) : "~";
  }

  if (typeof obj === "string") {
    return obj === "" ? "''" : quoteYaml(obj);
  }

  if (typeof obj === "object" && obj !== null) {
    if (seen.has(obj)) {
      return "[Circular reference]";
    }
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) {
      return "[]";
    }

    seen.add(obj);
    try {
      return (
        "\n" +
        obj
          .map(item => {
            const value = toYaml(item, indent + 1, depth + 1, maxDepth, seen);

            if (typeof item === "object" && item !== null) {
              const trimmedVal = value.replace(/^\n+/, "");
              const lines = trimmedVal.split("\n");
              const firstLine = lines.shift() || "";

              const rest = lines.join("\n");

              return (
                pad + "- " + firstLine.trimStart() + (rest ? "\n" + rest : "")
              );
            }

            return pad + "- " + value;
          })
          .join("\n")
      );
    } finally {
      seen.delete(obj);
    }
  }

  if (typeof obj === "object") {
    const keys = Object.keys(obj);

    if (keys.length === 0) {
      return "{}";
    }

    seen.add(obj);
    try {
      return (
        "\n" +
        keys
          .map(key => {
            const value = toYaml(
              obj[key],
              indent + 1,
              depth + 1,
              maxDepth,
              seen
            );

            const formattedKey = quoteYaml(key);

            const valueIsObject =
              typeof obj[key] === "object" &&
              obj[key] !== null &&
              !Array.isArray(obj[key]) &&
              Object.keys(obj[key]).length > 0;

            const valueIsArray = Array.isArray(obj[key]) && obj[key].length > 0;

            if ((valueIsObject || valueIsArray) && value.startsWith("\n")) {
              return `${pad}${formattedKey}:${value}`;
            }

            return `${pad}${formattedKey}: ${value}`;
          })
          .join("\n")
      );
    } finally {
      seen.delete(obj);
    }
  }

  return String(obj);
}

/* ------------------------------------------------------------------ */
/* JSON → CSV                                                         */
/* ------------------------------------------------------------------ */

function escapeCsv(value) {
  const stringValue = String(value);

  if (
    stringValue.includes(",") ||
    stringValue.includes('"') ||
    stringValue.includes("\n") ||
    stringValue.includes("\r")
  ) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

/**
 * Safely stringify array items for CSV cell serialization with cycle detection.
 */
function safeArrayToString(arr, seen = new Set()) {
  if (seen.has(arr)) {
    return "[Circular]";
  }
  seen.add(arr);
  try {
    return arr
      .map(item => {
        if (item === null || item === undefined) {
          return "";
        }
        if (typeof item === "object") {
          if (seen.has(item)) {
            return "[Circular]";
          }
          if (Array.isArray(item)) {
            return safeArrayToString(item, seen);
          }
          return String(item);
        }
        return String(item);
      })
      .join(",");
  } finally {
    seen.delete(arr);
  }
}

/**
 * Flatten a nested object to dot-notation keys.
 *
 * Example:
 * { a: { b: 1 } }
 * becomes:
 * { "a.b": 1 }
 */
function flattenObj(
  obj,
  prefix = "",
  result = {},
  seen = new Set(),
  depth = 0
) {
  if (depth > 64) {
    if (prefix) {
      result[prefix] = String(obj ?? "");
    } else if (typeof obj !== "object" || obj === null) {
      result["value"] = String(obj ?? "");
    }
    return result;
  }

  if (obj === null || obj === undefined) {
    if (prefix) {
      result[prefix] = "";
    }
    return result;
  }

  if (typeof obj === "object") {
    if (seen.has(obj)) {
      result[prefix || "value"] = "[Circular]";
      return result;
    }
  }

  if (typeof obj !== "object") {
    result[prefix || "value"] = String(obj);
    return result;
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) {
      if (prefix) {
        result[prefix] = "";
      }
      return result;
    }

    seen.add(obj);
    try {
      result[prefix || "value"] = safeArrayToString(obj, seen);
    } finally {
      seen.delete(obj);
    }
    return result;
  }

  const keys = Object.keys(obj);

  if (keys.length === 0) {
    if (prefix) {
      result[prefix] = "";
    }
    return result;
  }

  seen.add(obj);
  try {
    for (const key of keys) {
      const newPrefix = prefix ? `${prefix}.${key}` : key;

      flattenObj(obj[key], newPrefix, result, seen, depth + 1);
    }
  } finally {
    seen.delete(obj);
  }

  return result;
}

/**
 * Serialize a JavaScript value to CSV.
 *
 * Best suited for arrays of objects.
 * Other shapes are converted into a single row.
 */
function toCsv(obj) {
  if (obj === null || obj === undefined) {
    return "";
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) {
      return "";
    }

    const allKeys = new Set();
    const rows = obj.map(item => flattenObj(item));

    for (const row of rows) {
      for (const key of Object.keys(row)) {
        allKeys.add(key);
      }
    }

    if (allKeys.size === 0) {
      return "";
    }

    const headers = Array.from(allKeys);
    const lines = [headers.map(escapeCsv).join(",")];

    for (const row of rows) {
      const values = headers.map(header =>
        escapeCsv(row[header] !== undefined ? row[header] : "")
      );

      lines.push(values.join(","));
    }

    return lines.join("\n");
  }

  if (typeof obj === "object" && Object.keys(obj).length === 0) {
    return "";
  }

  const flattened = flattenObj(obj);
  const headers = Object.keys(flattened);

  if (headers.length === 0) {
    return "";
  }

  const values = headers.map(header =>
    escapeCsv(flattened[header] !== undefined ? flattened[header] : "")
  );

  return headers.map(escapeCsv).join(",") + "\n" + values.join(",");
}

/* ------------------------------------------------------------------ */
/* JSON → XML                                                         */
/* ------------------------------------------------------------------ */

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function isValidXmlName(name) {
  return /^[a-zA-Z_][\w.-]*$/.test(name);
}

function sanitizeXmlName(name) {
  let sanitized = name.replace(/[^a-zA-Z0-9_.-]/g, "_");

  if (!/^[a-zA-Z_]/.test(sanitized)) {
    sanitized = "_" + sanitized;
  }

  return sanitized || "item";
}

/**
 * Singular form of a list name, used to name its XML items.
 * English has many exceptions, so this covers the common cases only.
 * If more exceptions come up, name every item "item" instead of adding
 * a dependency.
 */
function singularName(name) {
  // Already singular, or the same in both forms.
  if (
    /(ss|status|bus|virus|campus|bonus|analysis|basis|axis|news|series|species)$/i.test(
      name
    )
  ) {
    return name;
  }
  if (/(movie|cookie|cache)s$/i.test(name)) {
    return name.slice(0, -1);
  }
  if (/[^aeiou]ies$/i.test(name)) {
    return name.slice(0, -3) + "y";
  }
  if (/(ss|x|ch|sh|status|bus|virus|campus|bonus|alias)es$/i.test(name)) {
    return name.slice(0, -2);
  }
  return name.replace(/s$/i, "") || "item";
}

/**
 * Serialize a JavaScript value to XML.
 *
 * @param {*} obj
 * @param {string} rootName
 * @param {number} indent
 * @param {number} depth
 * @param {number} maxDepth
 * @param {Set} seen
 */
function toXml(
  obj,
  rootName = "root",
  indent = 0,
  depth = 0,
  maxDepth = MAX_CONVERTER_DEPTH,
  seen = new Set()
) {
  if (indent > 64) {
    return `${"  ".repeat(indent)}<${rootName}/>`;
  }

  const pad = "  ".repeat(indent);
  const name = isValidXmlName(rootName) ? rootName : sanitizeXmlName(rootName);

  if (depth > maxDepth) {
    return `${pad}<${name}>[Depth limit exceeded]</${name}>`;
  }

  if (obj === null || obj === undefined) {
    return `${pad}<${name}/>`;
  }

  if (typeof obj === "object" && obj !== null) {
    if (seen.has(obj)) {
      return `${pad}<${name}>[Circular reference]</${name}>`;
    }
  }

  if (
    typeof obj === "string" ||
    typeof obj === "number" ||
    typeof obj === "boolean"
  ) {
    return `${pad}<${name}>` + escapeXml(String(obj)) + `</${name}>`;
  }

  if (Array.isArray(obj)) {
    if (obj.length === 0) {
      return `${pad}<${name}/>`;
    }

    seen.add(obj);
    try {
      const items = obj
        .map(item =>
          toXml(item, singularName(name), indent + 1, depth + 1, maxDepth, seen)
        )
        .join("\n");

      return `${pad}<${name}>\n` + `${items}\n` + `${pad}</${name}>`;
    } finally {
      seen.delete(obj);
    }
  }

  if (typeof obj === "object") {
    const keys = Object.keys(obj);

    if (keys.length === 0) {
      return `${pad}<${name}/>`;
    }

    seen.add(obj);
    try {
      const children = keys
        .map(key => {
          const childName = isValidXmlName(key) ? key : sanitizeXmlName(key);

          return toXml(
            obj[key],
            childName,
            indent + 1,
            depth + 1,
            maxDepth,
            seen
          );
        })
        .join("\n");

      return `${pad}<${name}>\n` + `${children}\n` + `${pad}</${name}>`;
    } finally {
      seen.delete(obj);
    }
  }

  return `${pad}<${name}>` + escapeXml(String(obj)) + `</${name}>`;
}

/* ------------------------------------------------------------------ */
/* Formatting & Minification                                          */
/* ------------------------------------------------------------------ */

function formatJSON(text, indent) {
  if (indent === undefined) {
    indent = 2;
  }

  try {
    const obj = JSON.parse(text);
    return JSON.stringify(obj, null, indent);
  } catch {
    return text;
  }
}

function minifyJSON(text) {
  try {
    const obj = JSON.parse(text);
    return JSON.stringify(obj);
  } catch {
    return text;
  }
}

/* ------------------------------------------------------------------ */
/* Syntax Highlighting                                                */
/* ------------------------------------------------------------------ */

/**
 * Return HTML with <span> tags for JSON syntax highlighting.
 */
function highlightJSON(text) {
  let html = "";
  let index = 0;

  while (index < text.length) {
    // Whitespace
    if (
      text[index] === " " ||
      text[index] === "\n" ||
      text[index] === "\r" ||
      text[index] === "\t"
    ) {
      html += text[index];
      index++;
      continue;
    }

    // String
    if (text[index] === '"') {
      const start = index;
      index++;

      while (index < text.length) {
        if (text[index] === "\\") {
          index += 2;
        } else if (text[index] === '"') {
          index++;
          break;
        } else {
          index++;
        }
      }

      const token = text.slice(start, index);

      html += `<span class="hl-string">${escapeHtml(token)}</span>`;
      continue;
    }

    // Number
    if (text[index] === "-" || (text[index] >= "0" && text[index] <= "9")) {
      const start = index;

      if (text[index] === "-") {
        index++;
      }

      while (index < text.length && /[0-9eE.+-]/.test(text[index])) {
        if (
          (text[index] === "+" || text[index] === "-") &&
          index > start &&
          text[index - 1] !== "e" &&
          text[index - 1] !== "E"
        ) {
          break;
        }

        index++;
      }

      const token = text.slice(start, index);

      html += `<span class="hl-number">${escapeHtml(token)}</span>`;
      continue;
    }

    // true
    if (text.slice(index, index + 4) === "true") {
      html += '<span class="hl-boolean">true</span>';
      index += 4;
      continue;
    }

    // false
    if (text.slice(index, index + 5) === "false") {
      html += '<span class="hl-boolean">false</span>';
      index += 5;
      continue;
    }

    // null
    if (text.slice(index, index + 4) === "null") {
      html += '<span class="hl-null">null</span>';
      index += 4;
      continue;
    }

    // Punctuation & characters
    const codePoint = text.codePointAt(index);
    const charLen = codePoint > 0xffff ? 2 : 1;
    const character = text.slice(index, index + charLen);

    if ("{}[],:".includes(character)) {
      html += `<span class="hl-punct">${escapeHtml(character)}</span>`;
    } else {
      html += escapeHtml(character);
    }

    index += charLen;
  }

  return html;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const escapeHtml =
  typeof window !== "undefined" && window.CradleEscape
    ? window.CradleEscape.escapeHtml
    : require("../../../src/components/ui/escapeHtml.js").escapeHtml;

/* ------------------------------------------------------------------ */
/* Module Exports                                                     */
/* ------------------------------------------------------------------ */

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    parseJSON,
    toYaml,
    toCsv,
    toXml,
    formatJSON,
    minifyJSON,
    highlightJSON,
  };
}

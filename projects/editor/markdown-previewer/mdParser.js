export const DEFAULT_MARKDOWN = `# Welcome to Markdown Previewer

A lightweight, **zero-dependency** Markdown parser and live HTML previewer built for Cradle.

## Features

- **Headings** (H1–H6)
- *Italic*, **bold**, ~~strikethrough~~, and \`inline code\`
- Safe HTML escaping against XSS injection
- Blockquotes, lists, horizontal rules, links, and fenced code blocks

> Tip: Toggle between **Split**, **Editor**, and **Preview** views above.

### Code Example

\`\`\`js
function greet(name) {
  return \`Hello, \${name}!\`;
}
console.log(greet("Cradle"));
\`\`\`

1. Write Markdown on the left
2. Inspect rendered HTML or raw source on the right
3. Copy or download the result as \`.html\` or \`.md\`

---

Built with pure ES modules. Check out the [Cradle Home](../../../index.html).
`;

export function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&")
        .replace(/</g, "<")
        .replace(/>/g, ">")
        .replace(/"/g, """)
            .replace(/'/g, "'");
}

export function sanitizeUrl(rawUrl) {
    const url = String(rawUrl ?? "").trim();
    if (!url) return "#";
    if (/^(https?:|mailto:|#|\/|\.)/i.test(url)) {
        return escapeHtml(url);
    }
    return "#";
}

export function parseInline(text) {
    const codeTokens = [];
    let working = String(text ?? "").replace(/`([^`]+)`/g, (_, code) => {
        const idx = codeTokens.length;
        codeTokens.push(`<code>${escapeHtml(code)}</code>`);
        return `\x00CODE${idx}\x00`;
    });

    working = escapeHtml(working);

    working = working.replace(
        /!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
        (_, alt, src, title) => {
            const safeSrc = sanitizeUrl(src);
            const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
            return `<img src="${safeSrc}" alt="${alt}"${titleAttr} loading="lazy" />`;
        }
    );

    working = working.replace(
        /\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g,
        (_, label, href, title) => {
            const safeHref = sanitizeUrl(href);
            const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
            const relAttr = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
            return `<a href="${safeHref}"${titleAttr}${relAttr}>${label}</a>`;
        }
    );

    working = working.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
    working = working.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    working = working.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    working = working.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    working = working.replace(/_([^_]+)_/g, "<em>$1</em>");
    working = working.replace(/~~([^~]+)~~/g, "<del>$1</del>");

    working = working.replace(/\x00CODE(\d+)\x00/g, (_, idx) => codeTokens[Number(idx)] || "");
    return working;
}

export function parseMarkdownToHtml(markdown) {
    const normalized = String(markdown ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const lines = normalized.split("\n");
    const html = [];

    let i = 0;
    while (i < lines.length) {
        const line = lines[i];

        if (line.trim() === "") {
            i += 1;
            continue;
        }

        const fenceMatch = /^```([a-zA-Z0-9_-]*)\s*$/.exec(line.trim());
        if (fenceMatch) {
            const lang = fenceMatch[1] ? ` class="language-${escapeHtml(fenceMatch[1])}"` : "";
            const codeLines = [];
            i += 1;
            while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) {
                codeLines.push(escapeHtml(lines[i]));
                i += 1;
            }
            if (i < lines.length) i += 1;
            html.push(`<pre><code${lang}>${codeLines.join("\n")}</code></pre>`);
            continue;
        }

        const headingMatch = /^(#{1,6})\s+(.+?)\s*$/.exec(line);
        if (headingMatch) {
            const level = headingMatch[1].length;
            html.push(`<h${level}>${parseInline(headingMatch[2])}</h${level}>`);
            i += 1;
            continue;
        }

        if (/^(?:---|\*\*\*|___)\s*$/.test(line.trim())) {
            html.push("<hr />");
            i += 1;
            continue;
        }

        if (/^>\s?/.test(line)) {
            const quoteLines = [];
            while (i < lines.length && /^>\s?/.test(lines[i])) {
                quoteLines.push(lines[i].replace(/^>\s?/, ""));
                i += 1;
            }
            html.push(`<blockquote>${parseMarkdownToHtml(quoteLines.join("\n"))}</blockquote>`);
            continue;
        }

        if (/^[-*+]\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^[-*+]\s+/.test(lines[i])) {
                items.push(`<li>${parseInline(lines[i].replace(/^[-*+]\s+/, ""))}</li>`);
                i += 1;
            }
            html.push(`<ul>${items.join("")}</ul>`);
            continue;
        }

        if (/^\d+\.\s+/.test(line)) {
            const items = [];
            while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
                items.push(`<li>${parseInline(lines[i].replace(/^\d+\.\s+/, ""))}</li>`);
                i += 1;
            }
            html.push(`<ol>${items.join("")}</ol>`);
            continue;
        }

        const paraLines = [];
        while (
            i < lines.length &&
            lines[i].trim() !== "" &&
            !/^(#{1,6}\s+|```|>\s?|[-*+]\s+|\d+\.\s+|(?:---|\*\*\*|___)\s*$)/.test(lines[i].trim())
        ) {
            paraLines.push(lines[i].trim());
            i += 1;
        }
        if (paraLines.length > 0) {
            html.push(`<p>${parseInline(paraLines.join(" "))}</p>`);
        }
    }

    return html.join("\n");
}

export function getDocumentStats(markdown) {
    const text = String(markdown ?? "");
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = text.length;
    const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
    return { words, chars, lines };
}
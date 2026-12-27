#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, "..");

export const REQUIRED_FILES = Object.freeze([
  "index.html",
  "style.css",
  "script.js",
  "ARCHITECTURE.md",
]);

export const EXPECTED_HOME_LINK = "../../../index.html";
export const EXPECTED_THEME_SCRIPT = "../../../scripts/theme.js";

function stripHtmlComments(html) {
  return String(html || "").replace(/<!--[\s\S]*?-->/g, "");
}

function getLineNumber(source, index) {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i += 1) {
    if (source.charCodeAt(i) === 10) {
      line += 1;
    }
  }
  return line;
}

export function discoverMiniDirectories(rootDir = DEFAULT_ROOT) {
  const projectsDir = path.join(rootDir, "projects");
  if (!fs.existsSync(projectsDir)) {
    return [];
  }

  const minis = [];
  const categories = fs
    .readdirSync(projectsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const category of categories) {
    const categoryDir = path.join(projectsDir, category);
    const slugs = fs
      .readdirSync(categoryDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const slug of slugs) {
      minis.push({
        category,
        slug,
        miniPath: `projects/${category}/${slug}`,
        absoluteDir: path.join(categoryDir, slug),
      });
    }
  }

  return minis;
}

export function parseMarkdownSections(markdown) {
  const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
  const sections = [];
  let current = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const headingMatch = /^(#{1,6})\s+(.+?)\s*$/.exec(line);
    if (headingMatch) {
      if (current) {
        sections.push(current);
      }
      current = {
        level: headingMatch[1].length,
        title: headingMatch[2],
        line: i + 1,
        bodyLines: [],
      };
    } else if (current) {
      current.bodyLines.push(line);
    }
  }

  if (current) {
    sections.push(current);
  }

  return sections.map((sec) => ({
    ...sec,
    content: sec.bodyLines.join("\n").trim(),
  }));
}

export function auditArchitectureMarkdown(markdown, relativeFile) {
  const violations = [];
  const trimmed = String(markdown || "").trim();

  if (!trimmed) {
    violations.push({
      rule: "empty-architecture-doc",
      file: relativeFile,
      line: 1,
      message: `"${relativeFile}" is empty.`,
    });
    return violations;
  }

  const sections = parseMarkdownSections(trimmed);
  if (sections.length === 0) {
    violations.push({
      rule: "missing-architecture-headings",
      file: relativeFile,
      line: 1,
      message: `"${relativeFile}" must contain at least one Markdown heading section.`,
    });
    return violations;
  }

  const hasSubsections = sections.some((s) => s.level >= 2);
  if (!hasSubsections) {
    violations.push({
      rule: "missing-architecture-sections",
      file: relativeFile,
      line: 1,
      message: `"${relativeFile}" must include at least one "##" section describing goals, structure, or design.`,
    });
  }

  for (const sec of sections) {
    if (sec.level >= 2 && sec.content.length === 0) {
      violations.push({
        rule: "empty-architecture-section",
        file: relativeFile,
        line: sec.line,
        message: `Section "## ${sec.title}" in "${relativeFile}" is empty.`,
      });
    }
  }

  return violations;
}

export function auditMiniHtmlContract(html, relativeFile) {
  const violations = [];
  const cleaned = stripHtmlComments(html);

  const homeLinkRegex = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi;
  let foundHomeLink = false;
  let homeMatch;
  while ((homeMatch = homeLinkRegex.exec(cleaned)) !== null) {
    const href = (homeMatch[1] ?? homeMatch[2] ?? "").trim();
    if (href === EXPECTED_HOME_LINK) {
      foundHomeLink = true;
      break;
    }
  }

  if (!foundHomeLink) {
    violations.push({
      rule: "missing-home-link",
      file: relativeFile,
      line: 1,
      message: `Missing relative Back to Home link (<a href="${EXPECTED_HOME_LINK}">) in "${relativeFile}".`,
    });
  }

  const scriptRegex = /<script\b[^>]*\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi;
  let foundThemeScript = false;
  let themeLine = 1;
  let scriptMatch;
  while ((scriptMatch = scriptRegex.exec(cleaned)) !== null) {
    const src = (scriptMatch[1] ?? scriptMatch[2] ?? "").trim();
    if (src === EXPECTED_THEME_SCRIPT) {
      foundThemeScript = true;
      themeLine = getLineNumber(cleaned, scriptMatch.index);
      break;
    }
  }

  if (!foundThemeScript) {
    violations.push({
      rule: "missing-theme-script",
      file: relativeFile,
      line: themeLine,
      message: `Missing shared theme script inclusion (<script src="${EXPECTED_THEME_SCRIPT}">) in "${relativeFile}".`,
    });
  }

  return violations;
}

export function auditMiniContract(miniEntry) {
  const violations = [];
  const presentFiles = [];
  const missingFiles = [];

  for (const fileName of REQUIRED_FILES) {
    const absPath = path.join(miniEntry.absoluteDir, fileName);
    const relPath = `${miniEntry.miniPath}/${fileName}`;
    if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
      missingFiles.push(fileName);
      violations.push({
        rule: "missing-required-file",
        file: relPath,
        line: 1,
        message: `Required contract file "${fileName}" is missing from "${miniEntry.miniPath}".`,
      });
    } else {
      presentFiles.push(fileName);
    }
  }

  const indexPath = path.join(miniEntry.absoluteDir, "index.html");
  if (fs.existsSync(indexPath) && fs.statSync(indexPath).isFile()) {
    const html = fs.readFileSync(indexPath, "utf8");
    violations.push(
      ...auditMiniHtmlContract(html, `${miniEntry.miniPath}/index.html`)
    );
  }

  const archPath = path.join(miniEntry.absoluteDir, "ARCHITECTURE.md");
  if (fs.existsSync(archPath) && fs.statSync(archPath).isFile()) {
    const markdown = fs.readFileSync(archPath, "utf8");
    violations.push(
      ...auditArchitectureMarkdown(markdown, `${miniEntry.miniPath}/ARCHITECTURE.md`)
    );
  }

  return {
    category: miniEntry.category,
    slug: miniEntry.slug,
    miniPath: miniEntry.miniPath,
    presentFiles,
    missingFiles,
    passed: violations.length === 0,
    violationCount: violations.length,
    violations,
  };
}

export function auditProjectsMiniContract(options = {}) {
  const rootDir = options.rootDir || DEFAULT_ROOT;
  const minis = discoverMiniDirectories(rootDir);
  const reports = [];
  let totalViolations = 0;

  for (const mini of minis) {
    const report = auditMiniContract(mini);
    totalViolations += report.violationCount;
    reports.push(report);
  }

  return {
    rootDir,
    passed: totalViolations === 0,
    minisAudited: reports.length,
    totalViolations,
    reports,
  };
}

export function formatMiniContractReport(summary) {
  const lines = [];
  lines.push("Cradle Mini-Project Contract & Architecture Audit");
  lines.push("=".repeat(58));
  lines.push(`Minis audited    : ${summary.minisAudited}`);
  lines.push(`Total violations : ${summary.totalViolations}`);
  lines.push("-".repeat(58));

  for (const rep of summary.reports) {
    if (rep.passed) {
      lines.push(`[PASS] ${rep.miniPath}`);
    } else {
      lines.push(`[FAIL] ${rep.miniPath} (${rep.violationCount} violation(s))`);
      for (const v of rep.violations) {
        lines.push(`  - ${v.file}:${v.line} [${v.rule}]: ${v.message}`);
      }
    }
  }

  return lines.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const jsonMode = process.argv.includes("--json");
  const summary = auditProjectsMiniContract({ rootDir: DEFAULT_ROOT });

  if (jsonMode) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(formatMiniContractReport(summary));
  }

  if (!summary.passed) {
    process.exit(1);
  }
}
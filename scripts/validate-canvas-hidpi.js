const fs = require("fs");
const path = require("path");
const { discoverProjects } = require("./project-discovery");

const REPO_ROOT = path.resolve(__dirname, "..");
const PROJECTS_DIR = path.join(REPO_ROOT, "projects");
const IGNORED_DIRS = new Set(["node_modules", ".git", ".vscode"]);

function toPosixPath(filePath) {
  return filePath.replace(/\\/g, "/");
}

function getJsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...getJsFiles(fullPath));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".js")) {
      results.push(fullPath);
    }
  }

  return results.sort();
}

function stripJsComments(code) {
  return String(code || "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
}

function isCanvasProject(htmlContent, combinedJsContent) {
  const cleanedHtml = String(htmlContent || "").replace(/<!--[\s\S]*?-->/g, "");
  const cleanedJs = stripJsComments(combinedJsContent);

  const hasCanvasTag = /<canvas\b/i.test(cleanedHtml);
  const hasCanvasApi =
    /\.getContext\(\s*["'](?:2d|webgl|webgl2)["']\s*\)|createElement\(\s*["']canvas["']\s*\)/.test(
      cleanedJs
    );

  return hasCanvasTag || hasCanvasApi;
}

function validateCanvasProjectContent(
  htmlContent,
  combinedJsContent,
  projectRelPath = "projects/misc/demo/"
) {
  const issues = [];
  if (!isCanvasProject(htmlContent, combinedJsContent)) {
    return issues;
  }

  const cleanedJs = stripJsComments(combinedJsContent);

  if (!/\bdevicePixelRatio\b/.test(cleanedJs)) {
    issues.push({
      project: projectRelPath,
      rule: "canvas-missing-hidpi",
      message: "Canvas-based project does not reference window.devicePixelRatio for HiDPI scaling.",
    });
  }

  const hasResizeHandling =
    /addEventListener\(\s*["']resize["']|\.onresize\s*=|\bResizeObserver\b/.test(cleanedJs);
  if (!hasResizeHandling) {
    issues.push({
      project: projectRelPath,
      rule: "canvas-missing-resize",
      message: "Canvas-based project does not handle window resize or ResizeObserver events.",
    });
  }

  return issues;
}

function validateCanvasHiDpi({
  projectsDir = PROJECTS_DIR,
  repoRoot = REPO_ROOT,
} = {}) {
  const projects = discoverProjects(projectsDir, repoRoot);
  const allIssues = [];
  let canvasProjects = 0;

  for (const project of projects) {
    const htmlPath = path.join(project.absPath, "index.html");
    const htmlContent = fs.existsSync(htmlPath)
      ? fs.readFileSync(htmlPath, "utf8")
      : "";
    const jsFiles = getJsFiles(project.absPath);
    const combinedJs = jsFiles
      .map(file => fs.readFileSync(file, "utf8"))
      .join("\n");

    if (isCanvasProject(htmlContent, combinedJs)) {
      canvasProjects++;
      allIssues.push(
        ...validateCanvasProjectContent(
          htmlContent,
          combinedJs,
          toPosixPath(project.relPath)
        )
      );
    }
  }

  return {
    checkedProjects: projects.length,
    canvasProjects,
    issues: allIssues,
  };
}

function main() {
  const warnOnly = process.argv.includes("--warn");
  const { checkedProjects, canvasProjects, issues } = validateCanvasHiDpi();

  console.log(
    `Scanned ${checkedProjects} mini-project(s) (${canvasProjects} canvas-based) for HiDPI & resize handling.`
  );

  if (issues.length === 0) {
    console.log("✅ All canvas-based mini-projects handle HiDPI scaling and resize.");
    return 0;
  }

  console.error(`Found ${issues.length} canvas HiDPI/resize issue(s):`);
  for (const issue of issues) {
    console.error(`  - [${issue.rule}] ${issue.project}: ${issue.message}`);
  }

  return warnOnly ? 0 : 1;
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = {
  isCanvasProject,
  validateCanvasProjectContent,
  validateCanvasHiDpi,
  main,
};

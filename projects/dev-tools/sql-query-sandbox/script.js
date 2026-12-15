import {
    createSampleDatabase,
    executeSqlQuery,
    exportRowsToCsv,
    exportRowsToJson,
} from "./sqlEngine.js";

const PRESET_QUERIES = Object.freeze({
    agg: `SELECT
  u.city,
  COUNT(p.id) AS project_count,
  SUM(p.stars) AS total_stars,
  AVG(p.stars) AS avg_stars,
  MAX(p.stars) AS top_stars
FROM users u
INNER JOIN projects p ON u.id = p.owner_id
WHERE u.active = 1
GROUP BY u.city
ORDER BY total_stars DESC`,
    "left-join": `SELECT
  u.id,
  u.name,
  u.city,
  p.title AS project_title,
  p.stars
FROM users u
LEFT JOIN projects p ON u.id = p.owner_id
ORDER BY u.id ASC`,
    "pr-activity": `SELECT
  pr.id AS pr_id,
  p.title AS project,
  u.name AS author,
  pr.status,
  pr.lines_changed
FROM pull_requests pr
INNER JOIN projects p ON pr.project_id = p.id
INNER JOIN users u ON pr.author_id = u.id
WHERE pr.lines_changed >= 100
ORDER BY pr.lines_changed DESC`,
});

function downloadTextFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderSchema(container, db) {
    container.replaceChildren();
    for (const [tableName, rows] of Object.entries(db)) {
        const card = document.createElement("div");
        card.className = "schema-table";

        const title = document.createElement("div");
        title.className = "schema-table-name";
        title.textContent = `${tableName} (${rows.length} rows)`;
        card.appendChild(title);

        const list = document.createElement("ul");
        list.className = "schema-cols";
        const sampleRow = rows[0] || {};
        for (const [col, val] of Object.entries(sampleRow)) {
            const li = document.createElement("li");
            li.textContent = `${col}: ${typeof val}`;
            list.appendChild(li);
        }

        card.appendChild(list);
        container.appendChild(card);
    }
}

function renderPlan(listEl, steps) {
    listEl.replaceChildren();
    for (const step of steps) {
        const li = document.createElement("li");
        const stageSpan = document.createElement("span");
        stageSpan.className = "plan-stage";
        stageSpan.textContent = `${step.stage}: `;
        li.append(
            stageSpan,
            document.createTextNode(`${step.detail} (${step.rowCount} row(s))`)
        );
        listEl.appendChild(li);
    }
}

function renderTable(wrapEl, columns, rows) {
    wrapEl.replaceChildren();
    if (!columns.length) {
        const empty = document.createElement("p");
        empty.style.padding = "0.75rem";
        empty.style.margin = "0";
        empty.textContent = "Query returned no columns.";
        wrapEl.appendChild(empty);
        return;
    }

    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");

    for (const col of columns) {
        const th = document.createElement("th");
        th.textContent = col;
        headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const row of rows) {
        const tr = document.createElement("tr");
        for (const col of columns) {
            const td = document.createElement("td");
            const val = row[col];
            if (val === null || val === undefined) {
                td.textContent = "NULL";
                td.className = "null-cell";
            } else {
                td.textContent = String(val);
            }
            tr.appendChild(td);
        }
        tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrapEl.appendChild(table);
}

function init() {
    const db = createSampleDatabase();
    const schemaListEl = document.getElementById("schema-list");
    const editorEl = document.getElementById("sql-editor");
    const runBtn = document.getElementById("run-sql-btn");
    const exportCsvBtn = document.getElementById("export-csv-btn");
    const exportJsonBtn = document.getElementById("export-json-btn");
    const statusEl = document.getElementById("sql-status");
    const planListEl = document.getElementById("plan-steps");
    const tableWrapEl = document.getElementById("results-table-wrap");
    const badgeEl = document.getElementById("row-count-badge");
    const presetBtns = document.querySelectorAll(".chip[data-preset]");

    if (!editorEl || !runBtn || !statusEl || !tableWrapEl) return;

    if (schemaListEl) {
        renderSchema(schemaListEl, db);
    }

    editorEl.value = PRESET_QUERIES.agg;
    let lastResult = { columns: [], rows: [] };

    function runCurrentQuery() {
        try {
            const start = performance.now();
            const result = executeSqlQuery(editorEl.value, db);
            const elapsedMs = (performance.now() - start).toFixed(2);
            lastResult = result;

            statusEl.classList.remove("is-error");
            statusEl.textContent = `Executed successfully in ${elapsedMs} ms (${result.rowCount} row(s)).`;
            if (badgeEl) {
                badgeEl.textContent = `${result.rowCount} row${result.rowCount === 1 ? "" : "s"}`;
            }
            if (planListEl) {
                renderPlan(planListEl, result.planSteps);
            }
            renderTable(tableWrapEl, result.columns, result.rows);
        } catch (err) {
            statusEl.classList.add("is-error");
            statusEl.textContent = err.message;
            if (planListEl) planListEl.replaceChildren();
            tableWrapEl.replaceChildren();
            if (badgeEl) badgeEl.textContent = "0 rows";
        }
    }

    runBtn.addEventListener("click", runCurrentQuery);
    editorEl.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            runCurrentQuery();
        }
    });

    presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const key = btn.dataset.preset;
            if (key && PRESET_QUERIES[key]) {
                editorEl.value = PRESET_QUERIES[key];
                runCurrentQuery();
            }
        });
    });

    exportCsvBtn?.addEventListener("click", () => {
        const csv = exportRowsToCsv(lastResult.columns, lastResult.rows);
        downloadTextFile(csv, "cradle-sql-results.csv", "text/csv;charset=utf-8");
        statusEl.textContent = "Exported query results as CSV.";
    });

    exportJsonBtn?.addEventListener("click", () => {
        const json = exportRowsToJson(lastResult.rows);
        downloadTextFile(json, "cradle-sql-results.json", "application/json;charset=utf-8");
        statusEl.textContent = "Exported query results as JSON.";
    });

    runCurrentQuery();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
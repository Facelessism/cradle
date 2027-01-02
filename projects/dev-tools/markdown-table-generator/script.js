const rowsInput = document.getElementById("rows");
const colsInput = document.getElementById("cols");
const generateBtn = document.getElementById("generate-btn");
const gridContainer = document.getElementById("grid-container");
const markdownOutput = document.getElementById("markdown-output");
const copyBtn = document.getElementById("copy-btn");

function createGrid() {
  const rows = Math.max(1, parseInt(rowsInput.value, 10) || 1);
  const cols = Math.max(1, parseInt(colsInput.value, 10) || 1);

  const table = document.createElement("table");

  // Header row
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  for (let c = 0; c < cols; c++) {
    const th = document.createElement("th");
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = `Header ${c + 1}`;
    input.addEventListener("input", updateMarkdown);
    th.appendChild(input);
    headerRow.appendChild(th);
  }
  thead.appendChild(headerRow);
  table.appendChild(thead);

  // Body rows
  const tbody = document.createElement("tbody");
  for (let r = 0; r < rows; r++) {
    const tr = document.createElement("tr");
    for (let c = 0; c < cols; c++) {
      const td = document.createElement("td");
      const input = document.createElement("input");
      input.type = "text";
      input.placeholder = `Row ${r + 1}, Col ${c + 1}`;
      input.addEventListener("input", updateMarkdown);
      td.appendChild(input);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);

  gridContainer.innerHTML = "";
  gridContainer.appendChild(table);
  updateMarkdown();
}

function updateMarkdown() {
  const table = gridContainer.querySelector("table");
  if (!table) return;

  const headerInputs = table.querySelectorAll("thead input");
  const headers = Array.from(headerInputs).map((inp) => inp.value || inp.placeholder);

  const lines = [];
  lines.push(`| ${headers.join(" | ")} |`);
  lines.push(`| ${headers.map(() => "---").join(" | ")} |`);

  const bodyRows = table.querySelectorAll("tbody tr");
  bodyRows.forEach((tr) => {
    const cells = Array.from(tr.querySelectorAll("input")).map(
      (inp) => inp.value || ""
    );
    lines.push(`| ${cells.join(" | ")} |`);
  });

  markdownOutput.value = lines.join("\n");
}

copyBtn.addEventListener("click", () => {
  navigator.clipboard.writeText(markdownOutput.value).then(() => {
    const original = copyBtn.textContent;
    copyBtn.textContent = "Copied!";
    setTimeout(() => (copyBtn.textContent = original), 1500);
  });
});

generateBtn.addEventListener("click", createGrid);

// Build default 3x3 grid on page load
createGrid();
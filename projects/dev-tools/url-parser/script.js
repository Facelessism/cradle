const input = document.getElementById("urlInput");
const button = document.getElementById("parseBtn");
const stripTrackingBtn = document.getElementById("stripTrackingBtn");
const stripStatus = document.getElementById("stripStatus");
const builderSection = document.getElementById("builderSection");
const result = document.getElementById("result");

// Pure helpers live in urlEngine.js (loaded first) so they can be unit-tested.
const {
  detectURLType,
  detectFileType,
  escapeHTML,
  encodeURLComponentSafe,
  buildURLFromComponents,
  stripTrackingParams,
  isTrackingParam,
} = URLEngine;

let builderState = null;

button.addEventListener("click", () => {
  if (stripStatus) stripStatus.textContent = "";
  parseURL();
});

if (stripTrackingBtn) {
  stripTrackingBtn.addEventListener("click", () => {
    const res = stripTrackingParams(input.value);
    if (res.error || !res.url) {
      if (stripStatus) {
        stripStatus.textContent = res.error || "Please enter a valid URL.";
      }
      return;
    }

    input.value = res.url;
    if (stripStatus) {
      stripStatus.textContent = res.removed.length
        ? `Removed ${
            res.removed.length
          } tracking parameter(s): ${res.removed.join(", ")}`
        : "No tracking parameters found.";
    }
    parseURL();
  });
}

function parseURL() {
  try {
    let value = input.value.trim();

    if (!value) {
      throw new Error("Empty URL");
    }

    if (
      typeof URLEngine !== "undefined" &&
      typeof URLEngine.parseURLComponents === "function"
    ) {
      const { components, error } = URLEngine.parseURLComponents(value);
      if (error || !components) {
        throw new Error(error || "Invalid URL");
      }
    }

    // Add protocol if user enters example.com
    if (
      !value.startsWith("http://") &&
      !value.startsWith("https://") &&
      !value.startsWith("ftp://") &&
      !value.startsWith("mailto:") &&
      !value.startsWith("tel:")
    ) {
      value = "https://" + value;
    }

    const url = new URL(value);
    const pathname = url.pathname;
    const filename = pathname.split("/").filter(Boolean).pop() || "None";

    const extension = filename.includes(".")
      ? filename.split(".").pop().toLowerCase()
      : "None";

    const directory = pathname.substring(0, pathname.lastIndexOf("/")) || "/";

    const queryParams = [];

    url.searchParams.forEach((value, key) => {
      queryParams.push({
        key,
        value,
      });
    });

    const data = {
      // General

      Type: detectURLType(url, extension),
      FullURL: url.href,
      URLLength: `${url.href.length} characters`,
      Secure: url.protocol === "https:" ? "Yes" : "No",
      Protocol: url.protocol.replace(":", ""),
      Origin: url.origin,
      Host: url.host,
      Hostname: url.hostname,
      Port: url.port || "Default",
      Username: url.username || "None",
      Password: url.password ? "******" : "None",
      Path: encodeURLComponentSafe(pathname),
      Directory: encodeURLComponentSafe(directory),
      Filename: encodeURLComponentSafe(filename),
      Extension: extension,
      FileType: detectFileType(extension),
      Search: url.search ? encodeURLComponentSafe(url.search) : "None",
      Fragment: url.hash
        ? encodeURLComponentSafe(url.hash.replace("#", ""))
        : "None",
    };

    result.innerHTML = "";

    Object.entries(data).forEach(([key, value]) => {
      createRow(key, value);
    });

    // Query parameters section

    if (queryParams.length) {
      result.innerHTML += `
      <h3 class="section-title">
        Query Parameters
      </h3>
      `;

      queryParams.forEach(param => {
        createRow(
          encodeURLComponentSafe(param.key),
          encodeURLComponentSafe(param.value)
        );
      });
    }

    if (builderSection && url.protocol !== "mailto:") {
      builderState = {
        protocol: url.protocol.replace(":", ""),
        hostname: url.hostname,
        port: url.port || "",
        pathname: url.pathname,
        hash: url.hash ? url.hash.replace(/^#/, "") : "",
        queryParams: queryParams.map(p => ({
          key: p.key,
          value: p.value,
          enabled: true,
        })),
      };
      renderBuilder();
    } else if (builderSection) {
      builderSection.hidden = true;
      builderSection.innerHTML = "";
    }
  } catch (error) {
    if (builderSection) {
      builderSection.hidden = true;
      builderSection.innerHTML = "";
    }
    result.innerHTML = `
    <p class="error">
       Invalid URL
    </p>
    `;
  }
}

function renderBuilder() {
  if (!builderSection || !builderState) return;
  builderSection.hidden = false;

  const built = buildURLFromComponents(builderState);
  const builtUrl = built.url || "";

  builderSection.innerHTML = `
    <div class="builder-header">
      <h3>Interactive URL Builder</h3>
    </div>
    <div class="builder-grid">
      <div class="builder-field">
        <label for="buildProtocol">Protocol</label>
        <select id="buildProtocol">
          <option value="https" ${
            builderState.protocol === "https" ? "selected" : ""
          }>https</option>
          <option value="http" ${
            builderState.protocol === "http" ? "selected" : ""
          }>http</option>
          <option value="ftp" ${
            builderState.protocol === "ftp" ? "selected" : ""
          }>ftp</option>
        </select>
      </div>
      <div class="builder-field">
        <label for="buildHostname">Hostname</label>
        <input id="buildHostname" value="${escapeHTML(
          builderState.hostname
        )}" />
      </div>
      <div class="builder-field">
        <label for="buildPort">Port</label>
        <input id="buildPort" value="${escapeHTML(
          builderState.port
        )}" placeholder="Default" />
      </div>
      <div class="builder-field">
        <label for="buildPathname">Path</label>
        <input id="buildPathname" value="${escapeHTML(
          builderState.pathname
        )}" />
      </div>
      <div class="builder-field">
        <label for="buildHash">Fragment (#)</label>
        <input id="buildHash" value="${escapeHTML(
          builderState.hash
        )}" placeholder="section" />
      </div>
    </div>
    <div class="query-editor">
      <div class="query-editor-header">
        <h4>Query Parameter Editor</h4>
        <button id="addParamBtn" class="add-param-btn secondary-btn" type="button">+ Add Parameter</button>
      </div>
      <div id="queryEditorRows"></div>
    </div>
    <div class="builder-preview">
      <input id="builtUrlOutput" class="value" readonly aria-label="Reconstructed URL" value="${escapeHTML(
        builtUrl
      )}" />
      <button id="copyBuiltBtn" class="copy" type="button">Copy Built URL</button>
    </div>
    <div id="builderError" class="builder-error">${escapeHTML(
      built.error || ""
    )}</div>
  `;

  const rowsContainer = builderSection.querySelector("#queryEditorRows");
  builderState.queryParams.forEach((param, idx) => {
    const row = document.createElement("div");
    row.className = `query-row${
      isTrackingParam(param.key) ? " is-tracking" : ""
    }`;
    row.innerHTML = `
      <input type="checkbox" class="param-enabled" aria-label="Enable parameter" ${
        param.enabled !== false ? "checked" : ""
      } />
      <input type="text" class="value param-key" placeholder="key" aria-label="Parameter key" value="${escapeHTML(
        param.key
      )}" />
      <input type="text" class="value param-value" placeholder="value" aria-label="Parameter value" value="${escapeHTML(
        param.value
      )}" />
      <button type="button" class="remove-param-btn">Remove</button>
    `;

    row.querySelector(".param-enabled").addEventListener("change", e => {
      builderState.queryParams[idx].enabled = e.target.checked;
      updateBuiltPreview();
    });
    row.querySelector(".param-key").addEventListener("input", e => {
      builderState.queryParams[idx].key = e.target.value;
      row.classList.toggle("is-tracking", isTrackingParam(e.target.value));
      updateBuiltPreview();
    });
    row.querySelector(".param-value").addEventListener("input", e => {
      builderState.queryParams[idx].value = e.target.value;
      updateBuiltPreview();
    });
    row.querySelector(".remove-param-btn").addEventListener("click", () => {
      builderState.queryParams.splice(idx, 1);
      renderBuilder();
      syncMainInputFromBuilder();
    });

    rowsContainer.appendChild(row);
  });

  builderSection
    .querySelector("#buildProtocol")
    .addEventListener("change", e => {
      builderState.protocol = e.target.value;
      updateBuiltPreview();
    });
  builderSection
    .querySelector("#buildHostname")
    .addEventListener("input", e => {
      builderState.hostname = e.target.value;
      updateBuiltPreview();
    });
  builderSection.querySelector("#buildPort").addEventListener("input", e => {
    builderState.port = e.target.value;
    updateBuiltPreview();
  });
  builderSection
    .querySelector("#buildPathname")
    .addEventListener("input", e => {
      builderState.pathname = e.target.value;
      updateBuiltPreview();
    });
  builderSection.querySelector("#buildHash").addEventListener("input", e => {
    builderState.hash = e.target.value;
    updateBuiltPreview();
  });

  builderSection.querySelector("#addParamBtn").addEventListener("click", () => {
    builderState.queryParams.push({ key: "", value: "", enabled: true });
    renderBuilder();
  });

  const copyBuiltBtn = builderSection.querySelector("#copyBuiltBtn");
  copyBuiltBtn.addEventListener("click", () => {
    const out = builderSection.querySelector("#builtUrlOutput");
    if (out && out.value) {
      navigator.clipboard.writeText(out.value);
      copyBuiltBtn.innerText = "Copied";
      setTimeout(() => {
        copyBuiltBtn.innerText = "Copy Built URL";
      }, 1000);
    }
  });
}

function updateBuiltPreview() {
  if (!builderSection || !builderState) return;
  const built = buildURLFromComponents(builderState);
  const out = builderSection.querySelector("#builtUrlOutput");
  const errEl = builderSection.querySelector("#builderError");
  if (out) out.value = built.url || "";
  if (errEl) errEl.textContent = built.error || "";
  if (built.url) {
    input.value = built.url;
  }
}

function syncMainInputFromBuilder() {
  const built = buildURLFromComponents(builderState);
  if (built.url) {
    input.value = built.url;
  }
}

function createRow(label, value) {
  const div = document.createElement("div");
  div.className = "item";
  div.innerHTML = `
    <strong>${escapeHTML(label)}</strong>

    <input
      class="value"
      value="${escapeHTML(value)}"
    />

    <button class="copy">
       Copy
    </button>

  `;

  const copyButton = div.querySelector(".copy");

  const inputField = div.querySelector(".value");

  copyButton.addEventListener("click", () => {
    navigator.clipboard.writeText(inputField.value);

    copyButton.innerText = " Copied";

    setTimeout(() => {
      copyButton.innerText = " Copy";
    }, 1000);
  });

  result.appendChild(div);
}

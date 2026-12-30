import {
    HTTP_STATUS_CLASSES,
    HTTP_METHODS,
    filterStatusCodes,
    filterHeaders,
} from "./httpData.js";

function init() {
    const searchInput = document.getElementById("search-input");
    const countBadge = document.getElementById("count-badge");
    const classTabs = document.getElementById("class-tabs");
    const codesGrid = document.getElementById("codes-grid");
    const methodsBody = document.getElementById("methods-body");
    const headersBody = document.getElementById("headers-body");

    if (!searchInput || !classTabs || !codesGrid || !methodsBody || !headersBody) {
        return;
    }

    let activeClass = "all";

    function renderTabs() {
        classTabs.replaceChildren();
        for (const tab of HTTP_STATUS_CLASSES) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `chip${tab.id === activeClass ? " is-active" : ""}`;
            btn.textContent = tab.label;
            btn.setAttribute("role", "tab");
            btn.setAttribute("aria-selected", String(tab.id === activeClass));
            btn.addEventListener("click", () => {
                activeClass = tab.id;
                renderTabs();
                renderFiltered();
            });
            classTabs.appendChild(btn);
        }
    }

    function renderMethods() {
        methodsBody.replaceChildren();
        for (const m of HTTP_METHODS) {
            const tr = document.createElement("tr");

            const tdMethod = document.createElement("td");
            const code = document.createElement("code");
            code.textContent = m.method;
            tdMethod.appendChild(code);

            const tdSafe = document.createElement("td");
            tdSafe.className = m.safe ? "pill-yes" : "pill-no";
            tdSafe.textContent = m.safe ? "Yes" : "No";

            const tdIdemp = document.createElement("td");
            tdIdemp.className = m.idempotent ? "pill-yes" : "pill-no";
            tdIdemp.textContent = m.idempotent ? "Yes" : "No";

            const tdCache = document.createElement("td");
            tdCache.className = m.cacheable ? "pill-yes" : "pill-no";
            tdCache.textContent = m.cacheable ? "Yes" : "No";

            const tdBody = document.createElement("td");
            tdBody.textContent = m.body;

            const tdPurpose = document.createElement("td");
            tdPurpose.textContent = m.purpose;

            tr.append(tdMethod, tdSafe, tdIdemp, tdCache, tdBody, tdPurpose);
            methodsBody.appendChild(tr);
        }
    }

    function renderFiltered() {
        const query = searchInput.value;
        const codes = filterStatusCodes(query, activeClass);
        const headers = filterHeaders(query);

        if (countBadge) {
            countBadge.textContent = `${codes.length} code${codes.length === 1 ? "" : "s"} • ${headers.length} header${headers.length === 1 ? "" : "s"}`;
        }

        codesGrid.replaceChildren();
        if (codes.length === 0) {
            const empty = document.createElement("div");
            empty.className = "http-card";
            empty.style.color = "var(--text-secondary)";
            empty.textContent = "No matching status codes found.";
            codesGrid.appendChild(empty);
        } else {
            for (const item of codes) {
                const card = document.createElement("article");
                card.className = `code-card cls-${item.cls}`;

                const head = document.createElement("div");
                head.className = "code-head";
                const num = document.createElement("span");
                num.className = "code-num";
                num.textContent = String(item.code);
                const title = document.createElement("span");
                title.className = "code-title";
                title.textContent = item.title;
                head.append(num, title);

                const summary = document.createElement("p");
                summary.className = "code-summary";
                summary.textContent = item.summary;

                const use = document.createElement("p");
                use.className = "code-use";
                use.textContent = `Use case: ${item.useCase}`;

                card.append(head, summary, use);
                codesGrid.appendChild(card);
            }
        }

        headersBody.replaceChildren();
        if (headers.length === 0) {
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 4;
            td.style.color = "var(--text-secondary)";
            td.textContent = "No matching headers found.";
            tr.appendChild(td);
            headersBody.appendChild(tr);
        } else {
            for (const h of headers) {
                const tr = document.createElement("tr");

                const tdName = document.createElement("td");
                const code = document.createElement("code");
                code.textContent = h.name;
                tdName.appendChild(code);

                const tdDir = document.createElement("td");
                tdDir.textContent = h.direction;

                const tdEx = document.createElement("td");
                const exCode = document.createElement("code");
                exCode.textContent = h.example;
                tdEx.appendChild(exCode);

                const tdDesc = document.createElement("td");
                tdDesc.textContent = h.desc;

                tr.append(tdName, tdDir, tdEx, tdDesc);
                headersBody.appendChild(tr);
            }
        }
    }

    searchInput.addEventListener("input", renderFiltered);

    renderTabs();
    renderMethods();
    renderFiltered();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
import {
    createScopedBoardStore,
    addCard,
    deleteCard,
    moveCardToColumn,
    moveCardByOffset,
    updateColumnWipLimit,
    getColumnWipStatus,
    getBoardWipWarnings,
    serializeBoardJson,
    parseBoardJson,
} from "./boardStore.js";

function init() {
    const store = createScopedBoardStore();
    let board = store.load();
    let draggedCardId = null;
    let focusedCardId = null;

    const boardTitleEl = document.getElementById("board-title");
    const columnsContainer = document.getElementById("board-columns");
    const announcementsEl = document.getElementById("board-announcements");
    const newCardForm = document.getElementById("new-card-form");
    const titleInput = document.getElementById("card-title-input");
    const columnSelect = document.getElementById("card-column-select");
    const prioritySelect = document.getElementById("card-priority-select");
    const tagInput = document.getElementById("card-tag-input");
    const exportBtn = document.getElementById("export-json-btn");
    const importBtn = document.getElementById("import-json-btn");
    const importFileInput = document.getElementById("import-file-input");
    const resetBtn = document.getElementById("reset-board-btn");

    if (!columnsContainer || !newCardForm || !columnSelect) return;

    function announce(message, severity = "") {
        if (!announcementsEl) return;
        announcementsEl.classList.remove("is-warn", "is-error");
        if (severity) {
            announcementsEl.classList.add(severity);
        }
        announcementsEl.textContent = message;
    }

    function syncColumnSelect() {
        const previous = columnSelect.value;
        columnSelect.replaceChildren();
        for (const col of board.columns) {
            const opt = document.createElement("option");
            opt.value = col.id;
            opt.textContent = col.title;
            columnSelect.appendChild(opt);
        }
        if (board.columns.some((c) => c.id === previous)) {
            columnSelect.value = previous;
        }
    }

    function commitBoard(nextBoard, statusMsg = "", severity = "") {
        board = store.save(nextBoard);
        renderBoard();

        const warnings = getBoardWipWarnings(board);
        if (warnings.length > 0) {
            const combined = warnings.map((w) => w.message).join(" ");
            announce(statusMsg ? `${statusMsg} — ${combined}` : combined, "is-warn");
        } else if (statusMsg) {
            announce(statusMsg, severity);
        }
    }

    function renderBoard() {
        if (boardTitleEl) {
            boardTitleEl.textContent = board.title;
        }
        syncColumnSelect();
        columnsContainer.replaceChildren();

        board.columns.forEach((col, colIndex) => {
            const wip = getColumnWipStatus(col);
            const section = document.createElement("section");
            section.className = "kanban-column";
            section.dataset.columnId = col.id;
            section.setAttribute("aria-label", `${col.title} column`);
            if (wip.isExceeded) {
                section.classList.add("is-wip-exceeded");
            }

            const header = document.createElement("div");
            header.className = "column-header";

            const titleWrap = document.createElement("div");
            titleWrap.className = "column-title-wrap";

            const heading = document.createElement("h2");
            heading.textContent = col.title;

            const countPill = document.createElement("span");
            countPill.className = "wip-pill";
            if (wip.isExceeded) countPill.classList.add("is-exceeded");
            else if (wip.isAtLimit) countPill.classList.add("is-warn");
            countPill.textContent = wip.hasLimit ? `${wip.count}/${wip.limit}` : `${wip.count}`;

            titleWrap.append(heading, countPill);

            const wipLabel = document.createElement("label");
            wipLabel.className = "wip-control";
            wipLabel.textContent = "WIP ";

            const wipInput = document.createElement("input");
            wipInput.type = "number";
            wipInput.min = "0";
            wipInput.max = "50";
            wipInput.value = String(col.wipLimit);
            wipInput.setAttribute("aria-label", `${col.title} WIP limit`);
            wipInput.addEventListener("change", () => {
                const parsed = Math.max(0, Math.floor(Number(wipInput.value) || 0));
                const res = updateColumnWipLimit(board, col.id, parsed);
                commitBoard(
                    res.board,
                    `Updated "${col.title}" WIP limit to ${parsed === 0 ? "unlimited" : parsed}.`
                );
            });

            wipLabel.appendChild(wipInput);
            header.append(titleWrap, wipLabel);

            const stack = document.createElement("div");
            stack.className = "cards-stack";

            section.addEventListener("dragover", (e) => {
                e.preventDefault();
                section.classList.add("is-drop-target");
            });

            section.addEventListener("dragleave", () => {
                section.classList.remove("is-drop-target");
            });

            section.addEventListener("drop", (e) => {
                e.preventDefault();
                section.classList.remove("is-drop-target");
                const droppedId = e.dataTransfer?.getData("text/plain") || draggedCardId;
                if (!droppedId) return;
                const result = moveCardToColumn(board, droppedId, col.id);
                focusedCardId = droppedId;
                commitBoard(result.board, `Moved "${result.card.title}" to ${col.title}.`);
            });

            col.cards.forEach((card, cardIndex) => {
                const cardEl = document.createElement("article");
                cardEl.className = "kanban-card";
                cardEl.tabIndex = 0;
                cardEl.draggable = true;
                cardEl.dataset.cardId = card.id;
                cardEl.setAttribute(
                    "aria-label",
                    `${card.title}, priority ${card.priority}, in ${col.title}. Use arrow keys to move.`
                );

                cardEl.addEventListener("dragstart", (e) => {
                    draggedCardId = card.id;
                    cardEl.classList.add("is-dragging");
                    if (e.dataTransfer) {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", card.id);
                    }
                });

                cardEl.addEventListener("dragend", () => {
                    draggedCardId = null;
                    cardEl.classList.remove("is-dragging");
                });

                cardEl.addEventListener("keydown", (e) => {
                    if (e.target !== cardEl) return;
                    if (e.key === "ArrowLeft" && colIndex > 0) {
                        e.preventDefault();
                        focusedCardId = card.id;
                        const res = moveCardByOffset(board, card.id, -1, 0);
                        commitBoard(
                            res.board,
                            `Moved "${card.title}" left to ${board.columns[colIndex - 1].title}.`
                        );
                    } else if (e.key === "ArrowRight" && colIndex < board.columns.length - 1) {
                        e.preventDefault();
                        focusedCardId = card.id;
                        const res = moveCardByOffset(board, card.id, 1, 0);
                        commitBoard(
                            res.board,
                            `Moved "${card.title}" right to ${board.columns[colIndex + 1].title}.`
                        );
                    } else if (e.key === "ArrowUp" && cardIndex > 0) {
                        e.preventDefault();
                        focusedCardId = card.id;
                        const res = moveCardByOffset(board, card.id, 0, -1);
                        commitBoard(res.board, `Moved "${card.title}" up in ${col.title}.`);
                    } else if (e.key === "ArrowDown" && cardIndex < col.cards.length - 1) {
                        e.preventDefault();
                        focusedCardId = card.id;
                        const res = moveCardByOffset(board, card.id, 0, 1);
                        commitBoard(res.board, `Moved "${card.title}" down in ${col.title}.`);
                    }
                });

                const metaTop = document.createElement("div");
                metaTop.className = "card-meta-top";

                const badge = document.createElement("span");
                badge.className = `priority-badge priority-${card.priority}`;
                badge.textContent = card.priority;
                metaTop.appendChild(badge);

                if (card.tag) {
                    const tagEl = document.createElement("span");
                    tagEl.className = "card-tag";
                    tagEl.textContent = `#${card.tag}`;
                    metaTop.appendChild(tagEl);
                }

                const titleEl = document.createElement("h3");
                titleEl.className = "card-title";
                titleEl.textContent = card.title;

                cardEl.append(metaTop, titleEl);

                if (card.description) {
                    const descEl = document.createElement("p");
                    descEl.className = "card-desc";
                    descEl.textContent = card.description;
                    cardEl.appendChild(descEl);
                }

                const controls = document.createElement("div");
                controls.className = "card-controls";

                const moveGroup = document.createElement("div");
                moveGroup.className = "move-group";

                const leftBtn = document.createElement("button");
                leftBtn.type = "button";
                leftBtn.className = "icon-btn";
                leftBtn.textContent = "←";
                leftBtn.disabled = colIndex === 0;
                leftBtn.setAttribute("aria-label", `Move ${card.title} left`);
                leftBtn.addEventListener("click", () => {
                    focusedCardId = card.id;
                    const res = moveCardByOffset(board, card.id, -1, 0);
                    commitBoard(
                        res.board,
                        `Moved "${card.title}" to ${board.columns[colIndex - 1].title}.`
                    );
                });

                const rightBtn = document.createElement("button");
                rightBtn.type = "button";
                rightBtn.className = "icon-btn";
                rightBtn.textContent = "→";
                rightBtn.disabled = colIndex === board.columns.length - 1;
                rightBtn.setAttribute("aria-label", `Move ${card.title} right`);
                rightBtn.addEventListener("click", () => {
                    focusedCardId = card.id;
                    const res = moveCardByOffset(board, card.id, 1, 0);
                    commitBoard(
                        res.board,
                        `Moved "${card.title}" to ${board.columns[colIndex + 1].title}.`
                    );
                });

                moveGroup.append(leftBtn, rightBtn);

                const delBtn = document.createElement("button");
                delBtn.type = "button";
                delBtn.className = "icon-btn delete-btn";
                delBtn.textContent = "Delete";
                delBtn.setAttribute("aria-label", `Delete ${card.title}`);
                delBtn.addEventListener("click", () => {
                    const next = deleteCard(board, card.id);
                    commitBoard(next, `Deleted "${card.title}".`);
                });

                controls.append(moveGroup, delBtn);
                cardEl.appendChild(controls);
                stack.appendChild(cardEl);
            });

            section.append(header, stack);
            columnsContainer.appendChild(section);
        });

        if (focusedCardId) {
            const target = columnsContainer.querySelector(
                `.kanban-card[data-card-id="${focusedCardId}"]`
            );
            if (target instanceof HTMLElement) {
                target.focus();
            }
            focusedCardId = null;
        }
    }

    newCardForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = titleInput.value.trim();
        if (!title) return;

        const result = addCard(board, columnSelect.value, {
            title,
            priority: prioritySelect.value,
            tag: tagInput.value.trim(),
        });

        titleInput.value = "";
        tagInput.value = "";
        focusedCardId = result.card.id;
        commitBoard(result.board, `Added "${result.card.title}".`);
    });

    exportBtn?.addEventListener("click", () => {
        const json = serializeBoardJson(board);
        const blob = new Blob([json], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "cradle-kanban-sprint.json";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        announce("Exported validated Kanban board JSON backup.");
    });

    importBtn?.addEventListener("click", () => importFileInput?.click());

    importFileInput?.addEventListener("change", async () => {
        const file = importFileInput.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const importedBoard = parseBoardJson(text);
            commitBoard(importedBoard, `Imported board "${importedBoard.title}".`);
        } catch (err) {
            announce(`Import failed: ${err.message}`, "is-error");
        } finally {
            importFileInput.value = "";
        }
    });

    resetBtn?.addEventListener("click", () => {
        const fresh = store.reset();
        commitBoard(fresh, "Reset board to default sprint template.");
    });

    commitBoard(board, "Sprint board loaded from scoped storage.");
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
export function createSampleDatabase() {
    return {
        users: [
            { id: 1, name: "Aarav Kulkarni", role: "Maintainer", city: "Pune", active: 1 },
            { id: 2, name: "Diya Nair", role: "Contributor", city: "Bengaluru", active: 1 },
            { id: 3, name: "Rohan Deshmukh", role: "Reviewer", city: "Mumbai", active: 1 },
            { id: 4, name: "Meera Joshi", role: "Contributor", city: "Pune", active: 0 },
            { id: 5, name: "Kabir Verma", role: "Mentor", city: "Delhi", active: 1 },
        ],
        projects: [
            { id: 101, owner_id: 1, title: "Cron Visualizer", category: "dev-tools", stars: 48 },
            { id: 102, owner_id: 2, title: "Mandelbrot Explorer", category: "math", stars: 72 },
            { id: 103, owner_id: 1, title: "Regex Railroad", category: "dev-tools", stars: 65 },
            { id: 104, owner_id: 3, title: "Kanban Sprint Board", category: "productivity", stars: 39 },
            { id: 105, owner_id: 99, title: "Orphan Prototype", category: "misc", stars: 11 },
        ],
        pull_requests: [
            { id: 1001, project_id: 101, author_id: 2, status: "merged", lines_changed: 320 },
            { id: 1002, project_id: 101, author_id: 3, status: "merged", lines_changed: 145 },
            { id: 1003, project_id: 102, author_id: 1, status: "open", lines_changed: 410 },
            { id: 1004, project_id: 103, author_id: 5, status: "merged", lines_changed: 280 },
            { id: 1005, project_id: 104, author_id: 2, status: "closed", lines_changed: 90 },
        ],
    };
}

function tokenizeSql(sql) {
    const tokens = [];
    let i = 0;

    while (i < sql.length) {
        const ch = sql[i];

        if (/\s/.test(ch)) {
            i += 1;
            continue;
        }

        if (ch === "-" && sql[i + 1] === "-") {
            while (i < sql.length && sql[i] !== "\n") i += 1;
            continue;
        }

        if (ch === "'" || ch === '"') {
            const quote = ch;
            i += 1;
            let str = "";
            while (i < sql.length) {
                if (sql[i] === quote && sql[i + 1] === quote) {
                    str += quote;
                    i += 2;
                } else if (sql[i] === quote) {
                    i += 1;
                    break;
                } else {
                    str += sql[i];
                    i += 1;
                }
            }
            tokens.push({ type: "STRING", value: str });
            continue;
        }

        if (/\d/.test(ch)) {
            let numStr = "";
            while (i < sql.length && /[\d.]/.test(sql[i])) {
                numStr += sql[i];
                i += 1;
            }
            const num = Number(numStr);
            if (Number.isNaN(num)) {
                throw new SyntaxError(`Invalid numeric literal "${numStr}".`);
            }
            tokens.push({ type: "NUMBER", value: num });
            continue;
        }

        const twoChar = sql.slice(i, i + 2);
        if (twoChar === "!=" || twoChar === "<>" || twoChar === "<=" || twoChar === ">=") {
            tokens.push({ type: "OP", value: twoChar === "<>" ? "!=" : twoChar });
            i += 2;
            continue;
        }

        if ("=<>+-*/(),.;".includes(ch)) {
            tokens.push({ type: ch === ";" ? "SEMI" : "SYMBOL", value: ch });
            i += 1;
            continue;
        }

        if (/[A-Za-z_]/.test(ch)) {
            let ident = "";
            while (i < sql.length && /[A-Za-z0-9_]/.test(sql[i])) {
                ident += sql[i];
                i += 1;
            }
            tokens.push({ type: "IDENT", value: ident });
            continue;
        }

        throw new SyntaxError(`Unexpected character "${ch}" in SQL query.`);
    }

    return tokens;
}

const AGGREGATE_FUNCS = new Set(["COUNT", "SUM", "AVG", "MIN", "MAX"]);

class SqlParser {
    constructor(tokens) {
        this.tokens = tokens.filter((t) => t.type !== "SEMI");
        this.pos = 0;
    }

    peek(offset = 0) {
        return this.tokens[this.pos + offset] || null;
    }

    consume() {
        const tok = this.tokens[this.pos] || null;
        this.pos += 1;
        return tok;
    }

    matchKeyword(kw) {
        const tok = this.peek();
        if (tok && tok.type === "IDENT" && tok.value.toUpperCase() === kw) {
            this.consume();
            return true;
        }
        return false;
    }

    expectKeyword(kw) {
        if (!this.matchKeyword(kw)) {
            const got = this.peek();
            throw new SyntaxError(
                `Expected keyword "${kw}", got "${got ? got.value : "EOF"}".`
            );
        }
    }

    matchSymbol(sym) {
        const tok = this.peek();
        if (tok && (tok.type === "SYMBOL" || tok.type === "OP") && tok.value === sym) {
            this.consume();
            return true;
        }
        return false;
    }

    expectSymbol(sym) {
        if (!this.matchSymbol(sym)) {
            const got = this.peek();
            throw new SyntaxError(
                `Expected "${sym}", got "${got ? got.value : "EOF"}".`
            );
        }
    }

    parseIdentifier() {
        const tok = this.peek();
        if (!tok || tok.type !== "IDENT") {
            throw new SyntaxError(
                `Expected identifier, got "${tok ? tok.value : "EOF"}".`
            );
        }
        this.consume();
        return tok.value;
    }

    parseColumnRef() {
        const first = this.parseIdentifier();
        if (this.matchSymbol(".")) {
            if (this.matchSymbol("*")) {
                return { table: first, column: "*" };
            }
            const col = this.parseIdentifier();
            return { table: first, column: col };
        }
        return { table: null, column: first };
    }

    parseTableRef() {
        const table = this.parseIdentifier();
        let alias = table;
        if (this.matchKeyword("AS")) {
            alias = this.parseIdentifier();
        } else {
            const next = this.peek();
            const reserved = new Set([
                "WHERE",
                "JOIN",
                "INNER",
                "LEFT",
                "ON",
                "GROUP",
                "HAVING",
                "ORDER",
                "LIMIT",
            ]);
            if (
                next &&
                next.type === "IDENT" &&
                !reserved.has(next.value.toUpperCase())
            ) {
                alias = this.parseIdentifier();
            }
        }
        return { table, alias };
    }

    parseSelectList() {
        const items = [];
        do {
            if (this.matchSymbol("*")) {
                items.push({ kind: "wildcard", table: null, alias: null });
                continue;
            }

            const tok = this.peek();
            const next = this.peek(1);
            if (
                tok &&
                tok.type === "IDENT" &&
                AGGREGATE_FUNCS.has(tok.value.toUpperCase()) &&
                next &&
                next.value === "("
            ) {
                const func = this.parseIdentifier().toUpperCase();
                this.expectSymbol("(");
                let arg;
                if (this.matchSymbol("*")) {
                    arg = { kind: "wildcard" };
                } else {
                    arg = { kind: "column", ref: this.parseColumnRef() };
                }
                this.expectSymbol(")");

                let alias = `${func.toLowerCase()}_${arg.kind === "wildcard" ? "all" : arg.ref.column
                    }`;
                if (this.matchKeyword("AS")) {
                    alias = this.parseIdentifier();
                } else if (this.peek() && this.peek().type === "IDENT" && this.peek().value.toUpperCase() !== "FROM") {
                    alias = this.parseIdentifier();
                }

                items.push({ kind: "aggregate", func, arg, alias });
                continue;
            }

            const ref = this.parseColumnRef();
            if (ref.column === "*") {
                items.push({ kind: "wildcard", table: ref.table, alias: null });
                continue;
            }

            let alias = ref.column;
            if (this.matchKeyword("AS")) {
                alias = this.parseIdentifier();
            } else if (
                this.peek() &&
                this.peek().type === "IDENT" &&
                this.peek().value.toUpperCase() !== "FROM"
            ) {
                alias = this.parseIdentifier();
            }

            items.push({ kind: "column", ref, alias });
        } while (this.matchSymbol(","));

        return items;
    }

    parseOperand() {
        const tok = this.peek();
        if (!tok) {
            throw new SyntaxError("Unexpected end of SQL expression.");
        }

        if (tok.type === "STRING") {
            this.consume();
            return { kind: "literal", value: tok.value };
        }

        if (tok.type === "NUMBER") {
            this.consume();
            return { kind: "literal", value: tok.value };
        }

        if (tok.type === "SYMBOL" && tok.value === "-") {
            this.consume();
            const numTok = this.consume();
            if (!numTok || numTok.type !== "NUMBER") {
                throw new SyntaxError("Expected number after unary minus.");
            }
            return { kind: "literal", value: -numTok.value };
        }

        if (tok.type === "IDENT" && tok.value.toUpperCase() === "NULL") {
            this.consume();
            return { kind: "literal", value: null };
        }

        const next = this.peek(1);
        if (
            tok.type === "IDENT" &&
            AGGREGATE_FUNCS.has(tok.value.toUpperCase()) &&
            next &&
            next.value === "("
        ) {
            const func = this.parseIdentifier().toUpperCase();
            this.expectSymbol("(");
            const arg = this.matchSymbol("*")
                ? { kind: "wildcard" }
                : { kind: "column", ref: this.parseColumnRef() };
            this.expectSymbol(")");
            return { kind: "aggregate", func, arg };
        }

        return { kind: "column", ref: this.parseColumnRef() };
    }

    parseCondition() {
        let left = this.parseSinglePredicate();
        while (true) {
            if (this.matchKeyword("AND")) {
                const right = this.parseSinglePredicate();
                left = { type: "AND", left, right };
            } else if (this.matchKeyword("OR")) {
                const right = this.parseSinglePredicate();
                left = { type: "OR", left, right };
            } else {
                break;
            }
        }
        return left;
    }

    parseSinglePredicate() {
        if (this.matchSymbol("(")) {
            const inner = this.parseCondition();
            this.expectSymbol(")");
            return inner;
        }

        const left = this.parseOperand();

        if (this.matchKeyword("IS")) {
            const negated = this.matchKeyword("NOT");
            this.expectKeyword("NULL");
            return {
                type: "IS_NULL",
                left,
                negated,
            };
        }

        if (this.matchKeyword("LIKE")) {
            const patternTok = this.consume();
            if (!patternTok || patternTok.type !== "STRING") {
                throw new SyntaxError("Expected string pattern after LIKE.");
            }
            return {
                type: "LIKE",
                left,
                pattern: patternTok.value,
            };
        }

        const opTok = this.peek();
        const validOps = new Set(["=", "!=", "<", ">", "<=", ">="]);
        if (!opTok || !validOps.has(opTok.value)) {
            throw new SyntaxError(
                `Expected comparison operator (=, !=, <, >, <=, >=, IS NULL, LIKE), got "${opTok ? opTok.value : "EOF"
                }".`
            );
        }
        this.consume();
        const right = this.parseOperand();
        return {
            type: "COMPARE",
            op: opTok.value,
            left,
            right,
        };
    }

    parseQuery() {
        this.expectKeyword("SELECT");
        const select = this.parseSelectList();
        this.expectKeyword("FROM");
        const from = this.parseTableRef();

        const joins = [];
        while (true) {
            let joinType = null;
            if (this.matchKeyword("INNER")) {
                this.expectKeyword("JOIN");
                joinType = "INNER";
            } else if (this.matchKeyword("LEFT")) {
                this.matchKeyword("OUTER");
                this.expectKeyword("JOIN");
                joinType = "LEFT";
            } else if (this.matchKeyword("JOIN")) {
                joinType = "INNER";
            }

            if (!joinType) break;

            const target = this.parseTableRef();
            this.expectKeyword("ON");
            const condition = this.parseCondition();
            joins.push({ joinType, target, condition });
        }

        const where = this.matchKeyword("WHERE") ? this.parseCondition() : null;

        let groupBy = [];
        if (this.matchKeyword("GROUP")) {
            this.expectKeyword("BY");
            do {
                groupBy.push(this.parseColumnRef());
            } while (this.matchSymbol(","));
        }

        const having = this.matchKeyword("HAVING") ? this.parseCondition() : null;

        let orderBy = [];
        if (this.matchKeyword("ORDER")) {
            this.expectKeyword("BY");
            do {
                const ref = this.parseColumnRef();
                let direction = "ASC";
                if (this.matchKeyword("DESC")) {
                    direction = "DESC";
                } else {
                    this.matchKeyword("ASC");
                }
                orderBy.push({ ref, direction });
            } while (this.matchSymbol(","));
        }

        let limit = null;
        if (this.matchKeyword("LIMIT")) {
            const limitTok = this.consume();
            if (!limitTok || limitTok.type !== "NUMBER" || !Number.isInteger(limitTok.value) || limitTok.value < 0) {
                throw new SyntaxError("LIMIT requires a non-negative integer.");
            }
            limit = limitTok.value;
        }

        if (this.pos < this.tokens.length) {
            throw new SyntaxError(`Unexpected token "${this.peek().value}" near end of query.`);
        }

        return {
            select,
            from,
            joins,
            where,
            groupBy,
            having,
            orderBy,
            limit,
        };
    }
}

function resolveColumnValue(rowContext, ref) {
    if (ref.table) {
        const tblObj = rowContext[ref.table];
        if (!tblObj) {
            throw new Error(`Unknown table or alias "${ref.table}".`);
        }
        if (!Object.prototype.hasOwnProperty.call(tblObj, ref.column)) {
            throw new Error(`Column "${ref.table}.${ref.column}" does not exist.`);
        }
        return tblObj[ref.column];
    }

    let foundCount = 0;
    let foundValue;
    for (const tblObj of Object.values(rowContext)) {
        if (tblObj && Object.prototype.hasOwnProperty.call(tblObj, ref.column)) {
            foundCount += 1;
            foundValue = tblObj[ref.column];
        }
    }

    if (foundCount === 0) {
        throw new Error(`Unknown column "${ref.column}".`);
    }
    if (foundCount > 1) {
        throw new Error(`Ambiguous column "${ref.column}": qualify with table alias.`);
    }
    return foundValue;
}

function computeAggregate(func, arg, groupRows) {
    if (func === "COUNT") {
        if (arg.kind === "wildcard") {
            return groupRows.length;
        }
        let count = 0;
        for (const ctx of groupRows) {
            const val = resolveColumnValue(ctx, arg.ref);
            if (val !== null && val !== undefined) count += 1;
        }
        return count;
    }

    const numericValues = [];
    for (const ctx of groupRows) {
        const val = resolveColumnValue(ctx, arg.ref);
        if (val !== null && val !== undefined) {
            numericValues.push(Number(val));
        }
    }

    if (numericValues.length === 0) {
        return null;
    }

    if (func === "SUM") {
        return numericValues.reduce((acc, v) => acc + v, 0);
    }
    if (func === "AVG") {
        const sum = numericValues.reduce((acc, v) => acc + v, 0);
        return Math.round((sum / numericValues.length) * 1000) / 1000;
    }
    if (func === "MIN") {
        return Math.min(...numericValues);
    }
    if (func === "MAX") {
        return Math.max(...numericValues);
    }
    throw new Error(`Unsupported aggregate function "${func}".`);
}

function evaluateOperand(operand, rowContext, groupRows = null) {
    if (operand.kind === "literal") {
        return operand.value;
    }
    if (operand.kind === "aggregate") {
        if (!groupRows) {
            throw new Error("Aggregate functions cannot be used in WHERE or JOIN ON clauses.");
        }
        return computeAggregate(operand.func, operand.arg, groupRows);
    }
    return resolveColumnValue(rowContext, operand.ref);
}

function evaluateCondition(node, rowContext, groupRows = null) {
    if (!node) return true;

    if (node.type === "AND") {
        return (
            evaluateCondition(node.left, rowContext, groupRows) &&
            evaluateCondition(node.right, rowContext, groupRows)
        );
    }

    if (node.type === "OR") {
        return (
            evaluateCondition(node.left, rowContext, groupRows) ||
            evaluateCondition(node.right, rowContext, groupRows)
        );
    }

    if (node.type === "IS_NULL") {
        const val = evaluateOperand(node.left, rowContext, groupRows);
        const isNull = val === null || val === undefined;
        return node.negated ? !isNull : isNull;
    }

    if (node.type === "LIKE") {
        const val = evaluateOperand(node.left, rowContext, groupRows);
        if (val === null || val === undefined) return false;
        const escaped = node.pattern
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/%/g, ".*")
            .replace(/_/g, ".");
        const regex = new RegExp(`^${escaped}$`, "i");
        return regex.test(String(val));
    }

    const leftVal = evaluateOperand(node.left, rowContext, groupRows);
    const rightVal = evaluateOperand(node.right, rowContext, groupRows);

    if (leftVal === null || leftVal === undefined || rightVal === null || rightVal === undefined) {
        return false;
    }

    switch (node.op) {
        case "=":
            return leftVal === rightVal;
        case "!=":
            return leftVal !== rightVal;
        case "<":
            return leftVal < rightVal;
        case ">":
            return leftVal > rightVal;
        case "<=":
            return leftVal <= rightVal;
        case ">=":
            return leftVal >= rightVal;
        default:
            return false;
    }
}

function buildNullRowTemplate(tableRows) {
    if (!tableRows || tableRows.length === 0) return {};
    const nullObj = {};
    for (const key of Object.keys(tableRows[0])) {
        nullObj[key] = null;
    }
    return nullObj;
}

export function executeSqlQuery(sql, database = createSampleDatabase()) {
    if (typeof sql !== "string" || !sql.trim()) {
        throw new Error("SQL query cannot be empty.");
    }

    const tokens = tokenizeSql(sql);
    const ast = new SqlParser(tokens).parseQuery();
    const planSteps = [];

    const baseTableRows = database[ast.from.table];
    if (!Array.isArray(baseTableRows)) {
        throw new Error(`Table "${ast.from.table}" does not exist.`);
    }

    let contexts = baseTableRows.map((row) => ({
        [ast.from.alias]: { ...row },
    }));

    planSteps.push({
        stage: "1. FROM Scan",
        detail: `Scanned table "${ast.from.table}" (alias "${ast.from.alias}")`,
        rowCount: contexts.length,
    });

    for (const join of ast.joins) {
        const rightTableRows = database[join.target.table];
        if (!Array.isArray(rightTableRows)) {
            throw new Error(`Joined table "${join.target.table}" does not exist.`);
        }

        const nullRight = buildNullRowTemplate(rightTableRows);
        const nextContexts = [];

        for (const leftCtx of contexts) {
            let matchedAny = false;
            for (const rightRow of rightTableRows) {
                const candidate = {
                    ...leftCtx,
                    [join.target.alias]: { ...rightRow },
                };
                if (evaluateCondition(join.condition, candidate)) {
                    nextContexts.push(candidate);
                    matchedAny = true;
                }
            }

            if (!matchedAny && join.joinType === "LEFT") {
                nextContexts.push({
                    ...leftCtx,
                    [join.target.alias]: { ...nullRight },
                });
            }
        }

        contexts = nextContexts;
        planSteps.push({
            stage: `2. ${join.joinType} JOIN`,
            detail: `Joined "${join.target.table}" AS "${join.target.alias}"`,
            rowCount: contexts.length,
        });
    }

    if (ast.where) {
        contexts = contexts.filter((ctx) => evaluateCondition(ast.where, ctx));
        planSteps.push({
            stage: "3. WHERE Filter",
            detail: "Applied row-level predicate filter",
            rowCount: contexts.length,
        });
    }

    const hasAggregates = ast.select.some((item) => item.kind === "aggregate");
    const isGrouped = ast.groupBy.length > 0 || hasAggregates;

    let projectedRecords = [];

    if (isGrouped) {
        const groupsMap = new Map();

        if (ast.groupBy.length === 0) {
            groupsMap.set("__all__", contexts);
        } else {
            for (const ctx of contexts) {
                const keyTuple = ast.groupBy.map((ref) => resolveColumnValue(ctx, ref));
                const keyStr = JSON.stringify(keyTuple);
                if (!groupsMap.has(keyStr)) {
                    groupsMap.set(keyStr, []);
                }
                groupsMap.get(keyStr).push(ctx);
            }
        }

        planSteps.push({
            stage: "4. GROUP BY & Aggregation",
            detail:
                ast.groupBy.length > 0
                    ? `Partitioned into ${groupsMap.size} group(s)`
                    : "Aggregated across entire result set",
            rowCount: groupsMap.size,
        });

        for (const groupRows of groupsMap.values()) {
            const representative = groupRows[0] || {};
            if (ast.having && !evaluateCondition(ast.having, representative, groupRows)) {
                continue;
            }

            const outRow = {};
            for (const item of ast.select) {
                if (item.kind === "aggregate") {
                    outRow[item.alias] = computeAggregate(item.func, item.arg, groupRows);
                } else if (item.kind === "column") {
                    outRow[item.alias] = resolveColumnValue(representative, item.ref);
                }
            }

            projectedRecords.push({ row: outRow, context: representative, groupRows });
        }
    } else {
        for (const ctx of contexts) {
            const outRow = {};
            for (const item of ast.select) {
                if (item.kind === "wildcard") {
                    const sources = item.table ? [ctx[item.table]] : Object.values(ctx);
                    for (const src of sources) {
                        if (!src) throw new Error(`Unknown table alias "${item.table}".`);
                        Object.assign(outRow, src);
                    }
                } else if (item.kind === "column") {
                    outRow[item.alias] = resolveColumnValue(ctx, item.ref);
                }
            }
            projectedRecords.push({ row: outRow, context: ctx, groupRows: null });
        }

        planSteps.push({
            stage: "4. SELECT Projection",
            detail: `Projected ${Object.keys(projectedRecords[0]?.row || {}).length} column(s)`,
            rowCount: projectedRecords.length,
        });
    }

    if (ast.orderBy.length > 0) {
        projectedRecords.sort((a, b) => {
            for (const ord of ast.orderBy) {
                const valA = Object.prototype.hasOwnProperty.call(a.row, ord.ref.column) && !ord.ref.table
                    ? a.row[ord.ref.column]
                    : resolveColumnValue(a.context, ord.ref);
                const valB = Object.prototype.hasOwnProperty.call(b.row, ord.ref.column) && !ord.ref.table
                    ? b.row[ord.ref.column]
                    : resolveColumnValue(b.context, ord.ref);

                if (valA === valB) continue;
                if (valA === null || valA === undefined) return 1;
                if (valB === null || valB === undefined) return -1;
                const cmp = valA < valB ? -1 : 1;
                return ord.direction === "DESC" ? -cmp : cmp;
            }
            return 0;
        });

        planSteps.push({
            stage: "5. ORDER BY Sort",
            detail: `Sorted by ${ast.orderBy.map((o) => `${o.ref.column}${o.direction}`).join(", ")}`,
            rowCount: projectedRecords.length,
        });
    }

    if (ast.limit !== null) {
        projectedRecords = projectedRecords.slice(0, ast.limit);
        planSteps.push({
            stage: "6. LIMIT Slice",
            detail: `Capped output to ${ast.limit} row(s)`,
            rowCount: projectedRecords.length,
        });
    }

    const rows = projectedRecords.map((r) => r.row);
    const columns =
        rows.length > 0
            ? Object.keys(rows[0])
            : ast.select.filter((s) => s.alias).map((s) => s.alias);

    return {
        columns,
        rows,
        rowCount: rows.length,
        planSteps,
    };
}

export function exportRowsToCsv(columns, rows) {
    const escapeCell = (value) => {
        if (value === null || value === undefined) return "";
        const str = String(value);
        if (/[",\r\n]/.test(str)) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };

    const lines = [columns.map(escapeCell).join(",")];
    for (const row of rows) {
        lines.push(columns.map((col) => escapeCell(row[col])).join(","));
    }
    return lines.join("\n");
}

export function exportRowsToJson(rows) {
    return JSON.stringify(rows, null, 2);
}
export const PRESET_RULES = Object.freeze({
    life: { name: "Conway's Life (B3/S23)", rule: "B3/S23" },
    highlife: { name: "HighLife (B36/S23)", rule: "B36/S23" },
    seeds: { name: "Seeds (B2/S)", rule: "B2/S" },
    daynight: { name: "Day & Night (B3678/S34678)", rule: "B3678/S34678" },
    replicator: { name: "Replicator (B1357/S1357)", rule: "B1357/S1357" },
});

export const PRESET_PATTERNS = Object.freeze({
    glider: {
        name: "Glider",
        rle: "x = 3, y = 3, rule = B3/S23\nbob$2bo$3o!",
    },
    pulsar: {
        name: "Pulsar (Period 3)",
        rle: "x = 13, y = 13, rule = B3/S23\n2b3o3b3o2b2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2b2$2b3o3b3o2b$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o2b!",
    },
    gosper: {
        name: "Gosper Glider Gun",
        rle: "x = 36, y = 9, rule = B3/S23\n24bo11b$22bobo11b$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o14b$2o8bo3bob2o4bobo11b$10bo5bo7bo11b$11bo3bo20b$12b2o!",
    },
    rpentomino: {
        name: "R-Pentomino",
        rle: "x = 3, y = 3, rule = B3/S23\nb2o$2o$bo!",
    },
});

export function parseRuleString(ruleStr) {
    if (typeof ruleStr !== "string" || !ruleStr.trim()) {
        throw new Error("Rule string must be a non-empty string.");
    }

    const trimmed = ruleStr.trim().toUpperCase();
    const bsMatch = trimmed.match(/^B([0-8]*)\/S([0-8]*)$/);
    if (bsMatch) {
        const birthDigits = [...new Set(bsMatch[1].split("").map(Number))].sort((a, b) => a - b);
        const survivalDigits = [...new Set(bsMatch[2].split("").map(Number))].sort((a, b) => a - b);
        const birthMask = new Uint8Array(9);
        const survivalMask = new Uint8Array(9);
        for (const d of birthDigits) birthMask[d] = 1;
        for (const d of survivalDigits) survivalMask[d] = 1;

        return {
            normalized: `B${birthDigits.join("")}/S${survivalDigits.join("")}`,
            birth: birthDigits,
            survival: survivalDigits,
            birthMask,
            survivalMask,
        };
    }

    const sbMatch = trimmed.match(/^([0-8]*)\/([0-8]*)$/);
    if (sbMatch) {
        return parseRuleString(`B${sbMatch[2]}/S${sbMatch[1]}`);
    }

    throw new Error(
        `Invalid cellular rule "${ruleStr}": expected format Bxxx/Sxxx (e.g., B3/S23).`
    );
}

export function decodeRlePattern(rleText) {
    if (typeof rleText !== "string" || !rleText.trim()) {
        throw new Error("RLE pattern input cannot be empty.");
    }

    const lines = rleText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith("#"));

    let declaredWidth = null;
    let declaredHeight = null;
    let rule = null;
    const bodyLines = [];

    for (const line of lines) {
        if (/^x\s*=/i.test(line)) {
            const xMatch = line.match(/x\s*=\s*(\d+)/i);
            const yMatch = line.match(/y\s*=\s*(\d+)/i);
            const rMatch = line.match(/rule\s*=\s*([^\s,]+)/i);
            if (xMatch) declaredWidth = Number(xMatch[1]);
            if (yMatch) declaredHeight = Number(yMatch[1]);
            if (rMatch) rule = rMatch[1];
        } else {
            bodyLines.push(line);
        }
    }

    const stream = bodyLines.join("");
    const cells = [];
    let runCountStr = "";
    let x = 0;
    let y = 0;
    let maxX = 0;

    for (let i = 0; i < stream.length; i += 1) {
        const ch = stream[i];
        if (ch >= "0" && ch <= "9") {
            runCountStr += ch;
            continue;
        }

        const run = runCountStr ? Number(runCountStr) : 1;
        runCountStr = "";

        if (ch === "b" || ch === ".") {
            x += run;
            if (x > maxX) maxX = x;
        } else if (ch === "o" || ch === "A") {
            for (let k = 0; k < run; k += 1) {
                cells.push({ x: x + k, y });
            }
            x += run;
            if (x > maxX) maxX = x;
        } else if (ch === "$") {
            y += run;
            x = 0;
        } else if (ch === "!") {
            break;
        } else if (!/\s/.test(ch)) {
            throw new Error(`Unsupported RLE token "${ch}".`);
        }
    }

    const width = Math.max(1, declaredWidth ?? maxX);
    const height = Math.max(1, declaredHeight ?? y + 1);

    return {
        width,
        height,
        rule,
        cells,
    };
}

export class CellularGrid {
    constructor(width = 72, height = 48, options = {}) {
        const w = Math.floor(Number(width));
        const h = Math.floor(Number(height));
        if (!Number.isInteger(w) || w < 4 || !Number.isInteger(h) || h < 4) {
            throw new RangeError("Grid width and height must be integers >= 4.");
        }

        this.width = w;
        this.height = h;
        this.boundary = options.boundary === "bounded" ? "bounded" : "toroidal";
        this.rule = parseRuleString(options.rule || "B3/S23");
        this.cells = new Uint8Array(w * h);
        this.nextCells = new Uint8Array(w * h);
        this.generation = 0;
    }

    indexOf(x, y) {
        return y * this.width + x;
    }

    getCell(x, y) {
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
            return 0;
        }
        return this.cells[this.indexOf(x, y)];
    }

    setCell(x, y, alive) {
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
            return;
        }
        this.cells[this.indexOf(x, y)] = alive ? 1 : 0;
    }

    toggleCell(x, y) {
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
            return;
        }
        const idx = this.indexOf(x, y);
        this.cells[idx] = this.cells[idx] ? 0 : 1;
    }

    clear() {
        this.cells.fill(0);
        this.nextCells.fill(0);
        this.generation = 0;
    }

    randomize(density = 0.28, rng = Math.random) {
        this.clear();
        const threshold = Math.max(0, Math.min(1, Number(density)));
        for (let i = 0; i < this.cells.length; i += 1) {
            this.cells[i] = rng() < threshold ? 1 : 0;
        }
    }

    getPopulation() {
        let total = 0;
        for (let i = 0; i < this.cells.length; i += 1) {
            total += this.cells[i];
        }
        return total;
    }

    stampRle(rleText, options = {}) {
        const decoded = decodeRlePattern(rleText);
        if (options.clear !== false) {
            this.clear();
        }
        const offsetX =
            options.offsetX !== undefined
                ? Math.floor(Number(options.offsetX))
                : Math.floor((this.width - decoded.width) / 2);
        const offsetY =
            options.offsetY !== undefined
                ? Math.floor(Number(options.offsetY))
                : Math.floor((this.height - decoded.height) / 2);

        for (const pt of decoded.cells) {
            this.setCell(offsetX + pt.x, offsetY + pt.y, 1);
        }
        return decoded;
    }

    step() {
        const { width, height, cells, nextCells, boundary, rule } = this;
        const { birthMask, survivalMask } = rule;
        const toroidal = boundary === "toroidal";

        for (let y = 0; y < height; y += 1) {
            const rowOffset = y * width;
            for (let x = 0; x < width; x += 1) {
                let neighbors = 0;

                for (let dy = -1; dy <= 1; dy += 1) {
                    let ny = y + dy;
                    if (toroidal) {
                        if (ny < 0) ny += height;
                        else if (ny >= height) ny -= height;
                    } else if (ny < 0 || ny >= height) {
                        continue;
                    }

                    const nRowOffset = ny * width;
                    for (let dx = -1; dx <= 1; dx += 1) {
                        if (dx === 0 && dy === 0) continue;
                        let nx = x + dx;
                        if (toroidal) {
                            if (nx < 0) nx += width;
                            else if (nx >= width) nx -= width;
                        } else if (nx < 0 || nx >= width) {
                            continue;
                        }
                        neighbors += cells[nRowOffset + nx];
                    }
                }

                const idx = rowOffset + x;
                const alive = cells[idx];
                nextCells[idx] = alive ? survivalMask[neighbors] : birthMask[neighbors];
            }
        }

        this.cells = nextCells;
        this.nextCells = cells;
        this.generation += 1;

        return {
            generation: this.generation,
            population: this.getPopulation(),
        };
    }
}
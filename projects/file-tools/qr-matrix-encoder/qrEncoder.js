export const ECC_LEVELS = Object.freeze({
    L: { code: "L", formatBits: 0b01, label: "Low (~7% recovery)" },
    M: { code: "M", formatBits: 0b00, label: "Medium (~15% recovery)" },
    Q: { code: "Q", formatBits: 0b11, label: "Quartile (~25% recovery)" },
    H: { code: "H", formatBits: 0b10, label: "High (~30% recovery)" },
});

const VERSION_SPECS = Object.freeze({
    1: {
        size: 21,
        alignmentCenters: [],
        levels: {
            L: { totalCodewords: 26, dataCodewords: 19, eccPerBlock: 7, blocks: 1 },
            M: { totalCodewords: 26, dataCodewords: 16, eccPerBlock: 10, blocks: 1 },
            Q: { totalCodewords: 26, dataCodewords: 13, eccPerBlock: 13, blocks: 1 },
            H: { totalCodewords: 26, dataCodewords: 9, eccPerBlock: 17, blocks: 1 },
        },
    },
    2: {
        size: 25,
        alignmentCenters: [6, 18],
        levels: {
            L: { totalCodewords: 44, dataCodewords: 34, eccPerBlock: 10, blocks: 1 },
            M: { totalCodewords: 44, dataCodewords: 28, eccPerBlock: 16, blocks: 1 },
            Q: { totalCodewords: 44, dataCodewords: 22, eccPerBlock: 22, blocks: 1 },
            H: { totalCodewords: 44, dataCodewords: 16, eccPerBlock: 28, blocks: 1 },
        },
    },
    3: {
        size: 29,
        alignmentCenters: [6, 22],
        levels: {
            L: { totalCodewords: 70, dataCodewords: 55, eccPerBlock: 15, blocks: 1 },
            M: { totalCodewords: 70, dataCodewords: 44, eccPerBlock: 26, blocks: 1 },
            Q: { totalCodewords: 70, dataCodewords: 34, eccPerBlock: 18, blocks: 2 },
            H: { totalCodewords: 70, dataCodewords: 26, eccPerBlock: 22, blocks: 2 },
        },
    },
    4: {
        size: 33,
        alignmentCenters: [6, 26],
        levels: {
            L: { totalCodewords: 100, dataCodewords: 80, eccPerBlock: 20, blocks: 1 },
            M: { totalCodewords: 100, dataCodewords: 64, eccPerBlock: 18, blocks: 2 },
            Q: { totalCodewords: 100, dataCodewords: 48, eccPerBlock: 26, blocks: 2 },
            H: { totalCodewords: 100, dataCodewords: 36, eccPerBlock: 16, blocks: 4 },
        },
    },
    5: {
        size: 37,
        alignmentCenters: [6, 30],
        levels: {
            L: { totalCodewords: 134, dataCodewords: 108, eccPerBlock: 26, blocks: 1 },
            M: { totalCodewords: 134, dataCodewords: 86, eccPerBlock: 24, blocks: 2 },
            Q: { totalCodewords: 134, dataCodewords: 62, eccPerBlock: 18, blocks: 4 },
            H: { totalCodewords: 134, dataCodewords: 46, eccPerBlock: 22, blocks: 4 },
        },
    },
    6: {
        size: 41,
        alignmentCenters: [6, 34],
        levels: {
            L: { totalCodewords: 172, dataCodewords: 136, eccPerBlock: 18, blocks: 2 },
            M: { totalCodewords: 172, dataCodewords: 108, eccPerBlock: 16, blocks: 4 },
            Q: { totalCodewords: 172, dataCodewords: 76, eccPerBlock: 24, blocks: 4 },
            H: { totalCodewords: 172, dataCodewords: 60, eccPerBlock: 28, blocks: 4 },
        },
    },
});

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
    let val = 1;
    for (let i = 0; i < 255; i += 1) {
        GF_EXP[i] = val;
        GF_LOG[val] = i;
        val <<= 1;
        if (val & 0x100) {
            val ^= 0x11d;
        }
    }
    for (let i = 255; i < 512; i += 1) {
        GF_EXP[i] = GF_EXP[i - 255];
    }
})();

export function gfAdd(a, b) {
    return (a ^ b) & 0xff;
}

export function gfMultiply(a, b) {
    const x = a & 0xff;
    const y = b & 0xff;
    if (x === 0 || y === 0) return 0;
    return GF_EXP[GF_LOG[x] + GF_LOG[y]];
}

export function gfDivide(a, b) {
    const x = a & 0xff;
    const y = b & 0xff;
    if (y === 0) {
        throw new RangeError("Division by zero in GF(256).");
    }
    if (x === 0) return 0;
    return GF_EXP[(GF_LOG[x] + 255 - GF_LOG[y]) % 255];
}

export function gfPolyMultiply(p, q) {
    const result = new Uint8Array(p.length + q.length - 1);
    for (let i = 0; i < p.length; i += 1) {
        if (p[i] === 0) continue;
        for (let j = 0; j < q.length; j += 1) {
            result[i + j] ^= gfMultiply(p[i], q[j]);
        }
    }
    return result;
}

export function buildReedSolomonGenerator(degree) {
    if (!Number.isInteger(degree) || degree < 1 || degree > 68) {
        throw new RangeError(`Invalid Reed-Solomon generator degree (${String(degree)}).`);
    }
    let poly = new Uint8Array([1]);
    for (let i = 0; i < degree; i += 1) {
        poly = gfPolyMultiply(poly, new Uint8Array([1, GF_EXP[i]]));
    }
    return poly;
}

export function computeReedSolomonEcc(dataBytes, eccLength) {
    const data = dataBytes instanceof Uint8Array ? dataBytes : new Uint8Array(dataBytes);
    const generator = buildReedSolomonGenerator(eccLength);
    const buffer = new Uint8Array(data.length + eccLength);
    buffer.set(data, 0);

    for (let i = 0; i < data.length; i += 1) {
        const leadCoeff = buffer[i];
        if (leadCoeff === 0) continue;
        for (let j = 0; j < generator.length; j += 1) {
            buffer[i + j] ^= gfMultiply(generator[j], leadCoeff);
        }
    }

    return buffer.slice(data.length);
}

function selectMinimalVersion(byteLength, eccLevel) {
    for (let ver = 1; ver <= 6; ver += 1) {
        const spec = VERSION_SPECS[ver].levels[eccLevel];
        const capacityBytes = spec.dataCodewords - 2;
        if (byteLength <= capacityBytes) {
            return ver;
        }
    }
    throw new RangeError(
        `Payload (${byteLength} UTF-8 bytes) exceeds Version 6 capacity at ECC level ${eccLevel}.`
    );
}

function buildDataCodewords(utf8Bytes, targetDataCodewords) {
    const bitStream = [];
    const pushBits = (val, bitCount) => {
        for (let i = bitCount - 1; i >= 0; i -= 1) {
            bitStream.push((val >>> i) & 1);
        }
    };

    pushBits(0b0100, 4);
    pushBits(utf8Bytes.length, 8);
    for (let i = 0; i < utf8Bytes.length; i += 1) {
        pushBits(utf8Bytes[i], 8);
    }

    const maxBits = targetDataCodewords * 8;
    const terminatorLen = Math.min(4, maxBits - bitStream.length);
    pushBits(0, terminatorLen);

    while (bitStream.length % 8 !== 0) {
        bitStream.push(0);
    }

    const codewords = new Uint8Array(targetDataCodewords);
    let byteIdx = 0;
    for (let i = 0; i < bitStream.length; i += 8) {
        let byteVal = 0;
        for (let b = 0; b < 8; b += 1) {
            byteVal = (byteVal << 1) | bitStream[i + b];
        }
        codewords[byteIdx] = byteVal;
        byteIdx += 1;
    }

    const padBytes = [0xec, 0x11];
    let padToggle = 0;
    while (byteIdx < targetDataCodewords) {
        codewords[byteIdx] = padBytes[padToggle];
        padToggle ^= 1;
        byteIdx += 1;
    }

    return codewords;
}

function interleaveCodewords(dataCodewords, levelSpec) {
    const numBlocks = levelSpec.blocks;
    const totalData = levelSpec.dataCodewords;
    const eccPerBlock = levelSpec.eccPerBlock;
    const shortBlockLen = Math.floor(totalData / numBlocks);
    const numLongBlocks = totalData % numBlocks;
    const numShortBlocks = numBlocks - numLongBlocks;

    const dataBlocks = [];
    const eccBlocks = [];
    let offset = 0;

    for (let b = 0; b < numBlocks; b += 1) {
        const blockLen = shortBlockLen + (b >= numShortBlocks ? 1 : 0);
        const slice = dataCodewords.slice(offset, offset + blockLen);
        offset += blockLen;
        dataBlocks.push(slice);
        eccBlocks.push(computeReedSolomonEcc(slice, eccPerBlock));
    }

    const interleaved = new Uint8Array(totalData + numBlocks * eccPerBlock);
    let writeIdx = 0;
    const maxDataLen = shortBlockLen + (numLongBlocks > 0 ? 1 : 0);

    for (let i = 0; i < maxDataLen; i += 1) {
        for (let b = 0; b < numBlocks; b += 1) {
            if (i < dataBlocks[b].length) {
                interleaved[writeIdx] = dataBlocks[b][i];
                writeIdx += 1;
            }
        }
    }

    for (let i = 0; i < eccPerBlock; i += 1) {
        for (let b = 0; b < numBlocks; b += 1) {
            interleaved[writeIdx] = eccBlocks[b][i];
            writeIdx += 1;
        }
    }

    return interleaved;
}

export function evaluateMaskCondition(maskId, r, c) {
    switch (maskId) {
        case 0:
            return (r + c) % 2 === 0;
        case 1:
            return r % 2 === 0;
        case 2:
            return c % 3 === 0;
        case 3:
            return (r + c) % 3 === 0;
        case 4:
            return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5:
            return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6:
            return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        case 7:
            return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        default:
            throw new RangeError(`Invalid QR mask id (${String(maskId)}): expected 0-7.`);
    }
}

function computeFormatBits(eccLevel, maskId) {
    const data = (ECC_LEVELS[eccLevel].formatBits << 3) | (maskId & 0x7);
    let rem = data << 10;
    const poly = 0x537;

    for (let i = 14; i >= 10; i -= 1) {
        if ((rem >>> i) & 1) {
            rem ^= poly << (i - 10);
        }
    }

    const unmasked = (data << 10) | rem;
    return unmasked ^ 0x5412;
}

export function scoreMaskPenalty(modules) {
    const size = modules.length;
    let penalty = 0;

    for (let r = 0; r < size; r += 1) {
        let runColor = modules[r][0];
        let runLen = 1;
        for (let c = 1; c < size; c += 1) {
            if (modules[r][c] === runColor) {
                runLen += 1;
                if (runLen === 5) penalty += 3;
                else if (runLen > 5) penalty += 1;
            } else {
                runColor = modules[r][c];
                runLen = 1;
            }
        }
    }

    for (let c = 0; c < size; c += 1) {
        let runColor = modules[0][c];
        let runLen = 1;
        for (let r = 1; r < size; r += 1) {
            if (modules[r][c] === runColor) {
                runLen += 1;
                if (runLen === 5) penalty += 3;
                else if (runLen > 5) penalty += 1;
            } else {
                runColor = modules[r][c];
                runLen = 1;
            }
        }
    }

    for (let r = 0; r < size - 1; r += 1) {
        for (let c = 0; c < size - 1; c += 1) {
            const color = modules[r][c];
            if (
                modules[r][c + 1] === color &&
                modules[r + 1][c] === color &&
                modules[r + 1][c + 1] === color
            ) {
                penalty += 3;
            }
        }
    }

    const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];

    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c <= size - 11; c += 1) {
            let m1 = true;
            let m2 = true;
            for (let k = 0; k < 11; k += 1) {
                if (modules[r][c + k] !== p1[k]) m1 = false;
                if (modules[r][c + k] !== p2[k]) m2 = false;
            }
            if (m1 || m2) penalty += 40;
        }
    }

    for (let c = 0; c < size; c += 1) {
        for (let r = 0; r <= size - 11; r += 1) {
            let m1 = true;
            let m2 = true;
            for (let k = 0; k < 11; k += 1) {
                if (modules[r + k][c] !== p1[k]) m1 = false;
                if (modules[r + k][c] !== p2[k]) m2 = false;
            }
            if (m1 || m2) penalty += 40;
        }
    }

    let darkCount = 0;
    for (let r = 0; r < size; r += 1) {
        for (let c = 0; c < size; c += 1) {
            if (modules[r][c] === 1) darkCount += 1;
        }
    }
    const percentDark = (darkCount * 100) / (size * size);
    const kSteps = Math.floor(Math.abs(percentDark - 50) / 5);
    penalty += kSteps * 10;

    return penalty;
}

function buildFunctionTemplate(version) {
    const spec = VERSION_SPECS[version];
    const size = spec.size;
    const modules = Array.from({ length: size }, () => new Uint8Array(size));
    const isFunction = Array.from({ length: size }, () => new Uint8Array(size));
    const roles = Array.from({ length: size }, () => Array(size).fill("data"));

    const setFuncModule = (r, c, dark, role) => {
        if (r < 0 || c < 0 || r >= size || c >= size) return;
        modules[r][c] = dark ? 1 : 0;
        isFunction[r][c] = 1;
        roles[r][c] = role;
    };

    const placeFinder = (topR, leftC) => {
        for (let dr = -1; dr <= 7; dr += 1) {
            for (let dc = -1; dc <= 7; dc += 1) {
                const r = topR + dr;
                const c = leftC + dc;
                if (r < 0 || c < 0 || r >= size || c >= size) continue;
                const inSeparator = dr === -1 || dr === 7 || dc === -1 || dc === 7;
                const inOuterRing = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                const inInnerCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                const dark = !inSeparator && (inOuterRing || inInnerCore);
                setFuncModule(r, c, dark, inSeparator ? "separator" : "finder");
            }
        }
    };

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    const centers = spec.alignmentCenters;
    for (const cr of centers) {
        for (const cc of centers) {
            if (
                (cr === 6 && cc === 6) ||
                (cr === 6 && cc === size - 7) ||
                (cr === size - 7 && cc === 6)
            ) {
                continue;
            }
            for (let dr = -2; dr <= 2; dr += 1) {
                for (let dc = -2; dc <= 2; dc += 1) {
                    const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                    setFuncModule(cr + dr, cc + dc, dark, "alignment");
                }
            }
        }
    }

    for (let i = 8; i < size - 8; i += 1) {
        const dark = i % 2 === 0;
        if (!isFunction[6][i]) setFuncModule(6, i, dark, "timing");
        if (!isFunction[i][6]) setFuncModule(i, 6, dark, "timing");
    }

    for (let i = 0; i <= 8; i += 1) {
        if (i !== 6) {
            setFuncModule(8, i, false, "format");
            setFuncModule(i, 8, false, "format");
        }
    }
    for (let i = 0; i < 8; i += 1) {
        setFuncModule(8, size - 1 - i, false, "format");
    }
    for (let i = 0; i < 7; i += 1) {
        setFuncModule(size - 1 - i, 8, false, "format");
    }
    setFuncModule(size - 8, 8, true, "dark-module");

    return { size, modules, isFunction, roles };
}

function writeFormatModules(modules, eccLevel, maskId) {
    const size = modules.length;
    const bits = computeFormatBits(eccLevel, maskId);

    for (let i = 0; i <= 5; i += 1) {
        modules[8][i] = (bits >>> i) & 1;
    }
    modules[8][7] = (bits >>> 6) & 1;
    modules[8][8] = (bits >>> 7) & 1;
    modules[7][8] = (bits >>> 8) & 1;
    for (let i = 9; i < 15; i += 1) {
        modules[14 - i][8] = (bits >>> i) & 1;
    }

    for (let i = 0; i < 8; i += 1) {
        modules[8][size - 1 - i] = (bits >>> i) & 1;
    }
    for (let i = 8; i < 15; i += 1) {
        modules[size - 15 + i][8] = (bits >>> i) & 1;
    }
}

export function encodeQrMatrix(text, options = {}) {
    if (typeof text !== "string" || text.length === 0) {
        throw new TypeError("Input text must be a non-empty string.");
    }

    const eccLevel = String(options.eccLevel || "M").toUpperCase();
    if (!Object.prototype.hasOwnProperty.call(ECC_LEVELS, eccLevel)) {
        throw new Error(`Invalid ECC level "${eccLevel}". Allowed: L, M, Q, H.`);
    }

    const utf8Bytes = new TextEncoder().encode(text);
    const version =
        options.version !== undefined
            ? Number(options.version)
            : selectMinimalVersion(utf8Bytes.length, eccLevel);

    if (!VERSION_SPECS[version]) {
        throw new RangeError(`Unsupported QR version ${String(version)} (supported: 1-6).`);
    }

    const levelSpec = VERSION_SPECS[version].levels[eccLevel];
    if (utf8Bytes.length > levelSpec.dataCodewords - 2) {
        throw new RangeError(
            `Text (${utf8Bytes.length} bytes) exceeds Version ${version}-${eccLevel} capacity (${levelSpec.dataCodewords - 2} bytes).`
        );
    }

    const dataCodewords = buildDataCodewords(utf8Bytes, levelSpec.dataCodewords);
    const finalCodewords = interleaveCodewords(dataCodewords, levelSpec);

    const bitSequence = [];
    for (let i = 0; i < finalCodewords.length; i += 1) {
        for (let b = 7; b >= 0; b -= 1) {
            bitSequence.push((finalCodewords[i] >>> b) & 1);
        }
    }

    const template = buildFunctionTemplate(version);
    const { size, isFunction, roles } = template;
    const baseModules = template.modules.map((row) => row.slice());

    let bitCursor = 0;
    let upward = true;
    for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
        if (rightCol === 6) rightCol -= 1;

        for (let step = 0; step < size; step += 1) {
            const r = upward ? size - 1 - step : step;
            for (let dc = 0; dc < 2; dc += 1) {
                const c = rightCol - dc;
                if (isFunction[r][c]) continue;
                const bit = bitCursor < bitSequence.length ? bitSequence[bitCursor] : 0;
                bitCursor += 1;
                baseModules[r][c] = bit;
                roles[r][c] =
                    bitCursor <= levelSpec.dataCodewords * 8 ? "data" : "ecc";
            }
        }
        upward = !upward;
    }

    const maskScores = [];
    let bestMaskId = 0;
    let bestPenalty = Infinity;
    let bestModules = null;

    const forcedMask =
        options.maskId !== undefined && options.maskId !== null
            ? Number(options.maskId)
            : null;

    for (let maskId = 0; maskId < 8; maskId += 1) {
        const candidate = baseModules.map((row) => row.slice());
        for (let r = 0; r < size; r += 1) {
            for (let c = 0; c < size; c += 1) {
                if (!isFunction[r][c] && evaluateMaskCondition(maskId, r, c)) {
                    candidate[r][c] ^= 1;
                }
            }
        }
        writeFormatModules(candidate, eccLevel, maskId);
        const penalty = scoreMaskPenalty(candidate);
        maskScores.push({ maskId, penalty });

        if (forcedMask !== null ? maskId === forcedMask : penalty < bestPenalty) {
            bestPenalty = penalty;
            bestMaskId = maskId;
            bestModules = candidate;
        }
    }

    return {
        version,
        size,
        eccLevel,
        maskId: bestMaskId,
        penaltyScore: bestPenalty,
        maskScores,
        byteLength: utf8Bytes.length,
        dataCodewordsCount: levelSpec.dataCodewords,
        eccCodewordsCount: levelSpec.eccPerBlock * levelSpec.blocks,
        modules: bestModules.map((row) => Array.from(row)),
        roles,
    };
}

export function renderQrSvgMarkup(qrResult, options = {}) {
    const quietZone = Math.max(0, Math.floor(Number(options.quietZone ?? 4)));
    const modulePx = Math.max(2, Math.floor(Number(options.moduleSize ?? 10)));
    const darkColor = options.darkColor || "#0f172a";
    const lightColor = options.lightColor || "#ffffff";

    const totalModules = qrResult.size + quietZone * 2;
    const pixelDim = totalModules * modulePx;
    const rects = [
        `<rect width="${pixelDim}" height="${pixelDim}" fill="${lightColor}" />`,
    ];

    for (let r = 0; r < qrResult.size; r += 1) {
        for (let c = 0; c < qrResult.size; c += 1) {
            if (qrResult.modules[r][c] === 1) {
                const x = (c + quietZone) * modulePx;
                const y = (r + quietZone) * modulePx;
                rects.push(
                    `<rect x="${x}" y="${y}" width="${modulePx}" height="${modulePx}" fill="${darkColor}" />`
                );
            }
        }
    }

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pixelDim} ${pixelDim}" width="${pixelDim}" height="${pixelDim}" shape-rendering="crispEdges" role="img" aria-label="Generated QR Code">`,
        ...rects.map((line) => `  ${line}`),
        `</svg>`,
    ].join("\n");
}
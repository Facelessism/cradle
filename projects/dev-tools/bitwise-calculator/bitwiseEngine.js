export const VALID_WIDTHS = Object.freeze([8, 16, 32]);

export const PRESET_EXAMPLES = Object.freeze({
    mask: {
        name: "Flag Masking (AND)",
        width: 8,
        signed: false,
        a: "0b10110110",
        b: "0b00001111",
        op: "AND",
        shift: 1,
    },
    toggle: {
        name: "Bit Flipping (XOR)",
        width: 8,
        signed: false,
        a: "0xA5",
        b: "0xFF",
        op: "XOR",
        shift: 1,
    },
    shiftLeft: {
        name: "Multiply by 4 (SHL)",
        width: 16,
        signed: false,
        a: "21",
        b: "2",
        op: "SHL",
        shift: 2,
    },
    twosComp: {
        name: "Signed Two's Complement",
        width: 8,
        signed: true,
        a: "-42",
        b: "15",
        op: "OR",
        shift: 1,
    },
});

export function getWidthMask(width = 32) {
    const w = VALID_WIDTHS.includes(Number(width)) ? Number(width) : 32;
    return w === 32 ? 0xffffffff : (1 << w) - 1;
}

export function normalizeBits(rawValue, width = 32) {
    const w = VALID_WIDTHS.includes(Number(width)) ? Number(width) : 32;
    const mask = getWidthMask(w);
    return (Math.trunc(Number(rawValue)) & mask) >>> 0;
}

export function toSignedValue(unsignedValue, width = 32) {
    const w = VALID_WIDTHS.includes(Number(width)) ? Number(width) : 32;
    const u = normalizeBits(unsignedValue, w);
    if (w === 32) {
        return u | 0;
    }
    const signBit = 1 << (w - 1);
    return (u & signBit) !== 0 ? u - (1 << w) : u;
}

export function parseIntegerInput(input, width = 32) {
    const raw = String(input ?? "").trim().replace(/_/g, "");
    if (!raw) {
        return 0;
    }

    let parsed;
    if (/^[+-]?0b[01]+$/i.test(raw)) {
        const sign = raw.startsWith("-") ? -1 : 1;
        const digits = raw.replace(/^[+-]?0b/i, "");
        parsed = sign * parseInt(digits, 2);
    } else if (/^[+-]?0x[0-9a-f]+$/i.test(raw)) {
        const sign = raw.startsWith("-") ? -1 : 1;
        const digits = raw.replace(/^[+-]?0x/i, "");
        parsed = sign * parseInt(digits, 16);
    } else if (/^[+-]?0o[0-7]+$/i.test(raw)) {
        const sign = raw.startsWith("-") ? -1 : 1;
        const digits = raw.replace(/^[+-]?0o/i, "");
        parsed = sign * parseInt(digits, 8);
    } else if (/^[+-]?\d+$/.test(raw)) {
        parsed = parseInt(raw, 10);
    } else {
        throw new SyntaxError(
            `Invalid integer literal "${input}". Use decimal, 0x hex, 0b binary, or 0o octal.`
        );
    }

    if (!Number.isFinite(parsed)) {
        throw new RangeError(`Integer "${input}" is out of range.`);
    }

    return normalizeBits(parsed, width);
}

export function formatBases(unsignedValue, width = 32, signed = false) {
    const w = VALID_WIDTHS.includes(Number(width)) ? Number(width) : 32;
    const u = normalizeBits(unsignedValue, w);
    const s = toSignedValue(u, w);
    const hexDigits = Math.ceil(w / 4);
    const binRaw = u.toString(2).padStart(w, "0");
    const binGrouped = binRaw.replace(/(.{4})(?=.)/g, "$1 ");

    return {
        width: w,
        unsigned: u,
        signed: s,
        dec: signed ? String(s) : String(u),
        hex: `0x${u.toString(16).toUpperCase().padStart(hexDigits, "0")}`,
        oct: `0o${u.toString(8)}`,
        bin: `0b${binRaw}`,
        binRaw,
        binGrouped,
        popcount: countSetBits(u),
    };
}

export function countSetBits(unsignedValue) {
    let n = unsignedValue >>> 0;
    let count = 0;
    while (n !== 0) {
        n &= n - 1;
        count += 1;
    }
    return count;
}

export function toggleBitAt(unsignedValue, bitIndex, width = 32) {
    const w = VALID_WIDTHS.includes(Number(width)) ? Number(width) : 32;
    const idx = Math.max(0, Math.min(w - 1, Math.floor(Number(bitIndex) || 0)));
    return normalizeBits(unsignedValue ^ (1 << idx), w);
}

export function evaluateBitwiseOperation(op, rawA, rawB = 0, width = 32, shiftAmount = 1) {
    const w = VALID_WIDTHS.includes(Number(width)) ? Number(width) : 32;
    const a = normalizeBits(rawA, w);
    const b = normalizeBits(rawB, w);
    const shift = Math.max(0, Math.min(w, Math.floor(Number(shiftAmount) || 0)));
    const operation = String(op || "AND").toUpperCase();

    let result;
    let expression;

    switch (operation) {
        case "AND":
            result = a & b;
            expression = "A & B";
            break;
        case "OR":
            result = a | b;
            expression = "A | B";
            break;
        case "XOR":
            result = a ^ b;
            expression = "A ^ B";
            break;
        case "NOT":
            result = ~a;
            expression = "~A";
            break;
        case "SHL":
            result = shift >= w ? 0 : a << shift;
            expression = `A << ${shift}`;
            break;
        case "SHR":
            result = shift >= w ? 0 : a >>> shift;
            expression = `A >>> ${shift}`;
            break;
        case "SAR": {
            const signedA = toSignedValue(a, w);
            result = shift >= w ? (signedA < 0 ? getWidthMask(w) : 0) : signedA >> shift;
            expression = `A >> ${shift}`;
            break;
        }
        case "ROL": {
            const s = shift % w;
            result = s === 0 ? a : (a << s) | (a >>> (w - s));
            expression = `ROL(A, ${shift})`;
            break;
        }
        case "ROR": {
            const s = shift % w;
            result = s === 0 ? a : (a >>> s) | (a << (w - s));
            expression = `ROR(A, ${shift})`;
            break;
        }
        default:
            throw new Error(`Unsupported bitwise operation "${op}".`);
    }

    return {
        op: operation,
        expression,
        width: w,
        a,
        b,
        shift,
        result: normalizeBits(result, w),
    };
}
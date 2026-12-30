export const UNIT_CATEGORIES = Object.freeze({
    length: {
        id: "length",
        label: "Length",
        baseUnit: "m",
        units: {
            mm: { label: "Millimeter", symbol: "mm", toBase: (v) => v * 0.001, fromBase: (v) => v / 0.001 },
            cm: { label: "Centimeter", symbol: "cm", toBase: (v) => v * 0.01, fromBase: (v) => v / 0.01 },
            m: { label: "Meter", symbol: "m", toBase: (v) => v, fromBase: (v) => v },
            km: { label: "Kilometer", symbol: "km", toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
            in: { label: "Inch", symbol: "in", toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
            ft: { label: "Foot", symbol: "ft", toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
            yd: { label: "Yard", symbol: "yd", toBase: (v) => v * 0.9144, fromBase: (v) => v / 0.9144 },
            mi: { label: "Mile", symbol: "mi", toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
        },
        defaultFrom: "km",
        defaultTo: "mi",
        defaultValue: 5,
    },
    mass: {
        id: "mass",
        label: "Mass",
        baseUnit: "kg",
        units: {
            mg: { label: "Milligram", symbol: "mg", toBase: (v) => v * 1e-6, fromBase: (v) => v / 1e-6 },
            g: { label: "Gram", symbol: "g", toBase: (v) => v * 0.001, fromBase: (v) => v / 0.001 },
            kg: { label: "Kilogram", symbol: "kg", toBase: (v) => v, fromBase: (v) => v },
            t: { label: "Metric Ton", symbol: "t", toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
            oz: { label: "Ounce", symbol: "oz", toBase: (v) => v * 0.028349523125, fromBase: (v) => v / 0.028349523125 },
            lb: { label: "Pound", symbol: "lb", toBase: (v) => v * 0.45359237, fromBase: (v) => v / 0.45359237 },
        },
        defaultFrom: "kg",
        defaultTo: "lb",
        defaultValue: 1,
    },
    temperature: {
        id: "temperature",
        label: "Temperature",
        baseUnit: "C",
        units: {
            C: { label: "Celsius", symbol: "°C", toBase: (v) => v, fromBase: (v) => v },
            F: { label: "Fahrenheit", symbol: "°F", toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
            K: { label: "Kelvin", symbol: "K", toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
        },
        defaultFrom: "C",
        defaultTo: "F",
        defaultValue: 25,
    },
    data: {
        id: "data",
        label: "Data Storage",
        baseUnit: "B",
        units: {
            B: { label: "Byte", symbol: "B", toBase: (v) => v, fromBase: (v) => v },
            KB: { label: "Kilobyte (1000)", symbol: "KB", toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
            MB: { label: "Megabyte (1000)", symbol: "MB", toBase: (v) => v * 1e6, fromBase: (v) => v / 1e6 },
            GB: { label: "Gigabyte (1000)", symbol: "GB", toBase: (v) => v * 1e9, fromBase: (v) => v / 1e9 },
            KiB: { label: "Kibibyte (1024)", symbol: "KiB", toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
            MiB: { label: "Mebibyte (1024)", symbol: "MiB", toBase: (v) => v * 1024 ** 2, fromBase: (v) => v / 1024 ** 2 },
            GiB: { label: "Gibibyte (1024)", symbol: "GiB", toBase: (v) => v * 1024 ** 3, fromBase: (v) => v / 1024 ** 3 },
        },
        defaultFrom: "GB",
        defaultTo: "GiB",
        defaultValue: 1,
    },
    speed: {
        id: "speed",
        label: "Speed",
        baseUnit: "mps",
        units: {
            mps: { label: "Meters / sec", symbol: "m/s", toBase: (v) => v, fromBase: (v) => v },
            kmh: { label: "Kilometers / hr", symbol: "km/h", toBase: (v) => v / 3.6, fromBase: (v) => v * 3.6 },
            mph: { label: "Miles / hr", symbol: "mph", toBase: (v) => v * 0.44704, fromBase: (v) => v / 0.44704 },
            kn: { label: "Knot", symbol: "kn", toBase: (v) => v * (1852 / 3600), fromBase: (v) => v / (1852 / 3600) },
        },
        defaultFrom: "kmh",
        defaultTo: "mph",
        defaultValue: 100,
    },
    time: {
        id: "time",
        label: "Time",
        baseUnit: "s",
        units: {
            ms: { label: "Millisecond", symbol: "ms", toBase: (v) => v * 0.001, fromBase: (v) => v / 0.001 },
            s: { label: "Second", symbol: "s", toBase: (v) => v, fromBase: (v) => v },
            min: { label: "Minute", symbol: "min", toBase: (v) => v * 60, fromBase: (v) => v / 60 },
            hr: { label: "Hour", symbol: "hr", toBase: (v) => v * 3600, fromBase: (v) => v / 3600 },
            d: { label: "Day", symbol: "d", toBase: (v) => v * 86400, fromBase: (v) => v / 86400 },
            wk: { label: "Week", symbol: "wk", toBase: (v) => v * 604800, fromBase: (v) => v / 604800 },
        },
        defaultFrom: "hr",
        defaultTo: "min",
        defaultValue: 2,
    },
});

export function listCategories() {
    return Object.values(UNIT_CATEGORIES).map((c) => ({ id: c.id, label: c.label }));
}

export function convertUnit(value, fromUnit, toUnit, categoryId) {
    const num = Number(value);
    if (!Number.isFinite(num)) {
        throw new TypeError("Input value must be a finite number.");
    }
    const category = UNIT_CATEGORIES[categoryId];
    if (!category) {
        throw new Error(`Unknown unit category "${categoryId}".`);
    }
    const from = category.units[fromUnit];
    const to = category.units[toUnit];
    if (!from) {
        throw new Error(`Unknown source unit "${fromUnit}" in category "${categoryId}".`);
    }
    if (!to) {
        throw new Error(`Unknown target unit "${toUnit}" in category "${categoryId}".`);
    }
    if (categoryId === "temperature" && fromUnit === "K" && num < 0) {
        throw new RangeError("Kelvin temperature cannot be negative.");
    }
    const baseValue = from.toBase(num);
    const result = to.fromBase(baseValue);
    if (categoryId === "temperature" && toUnit === "K" && result < -1e-9) {
        throw new RangeError("Converted temperature falls below absolute zero (0 K).");
    }
    return result;
}

export function convertToAll(value, fromUnit, categoryId) {
    const category = UNIT_CATEGORIES[categoryId];
    if (!category) {
        throw new Error(`Unknown unit category "${categoryId}".`);
    }
    return Object.entries(category.units).map(([id, meta]) => ({
        id,
        label: meta.label,
        symbol: meta.symbol,
        value: convertUnit(value, fromUnit, id, categoryId),
    }));
}

export function formatConvertedValue(value, maxDecimals = 6) {
    if (!Number.isFinite(value)) return "—";
    if (Object.is(value, -0) || Math.abs(value) === 0) return "0";
    const abs = Math.abs(value);
    if (abs >= 1e9 || (abs > 0 && abs < 1e-6)) {
        return value.toExponential(4);
    }
    const factor = 10 ** Math.max(0, Math.min(10, Math.floor(Number(maxDecimals))));
    const rounded = Math.round(value * factor) / factor;
    return String(Object.is(rounded, -0) ? 0 : rounded);
}
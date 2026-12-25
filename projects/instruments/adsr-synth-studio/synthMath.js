export const VALID_WAVEFORMS = new Set([
  "sine",
  "triangle",
  "sawtooth",
  "square",
]);
export const VALID_FILTER_TYPES = new Set(["lowpass", "highpass", "bandpass"]);

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

export const DEFAULT_ADSR = Object.freeze({
  attack: 0.04,
  decay: 0.22,
  sustain: 0.65,
  release: 0.45,
});

export function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, num));
}

export function midiToFrequency(midiNote, a4Hz = 440) {
  if (typeof midiNote !== "number" || !Number.isFinite(midiNote)) {
    throw new TypeError(
      `Invalid MIDI note (${String(midiNote)}): expected a finite number.`
    );
  }
  if (midiNote < 0 || midiNote > 127) {
    throw new RangeError(`MIDI note ${midiNote} out of bounds (0-127).`);
  }
  if (typeof a4Hz !== "number" || !Number.isFinite(a4Hz) || a4Hz <= 0) {
    throw new RangeError(
      `Invalid reference pitch (${String(a4Hz)}): expected positive Hz.`
    );
  }

  return a4Hz * 2 ** ((midiNote - 69) / 12);
}

export function frequencyToMidi(frequencyHz, a4Hz = 440) {
  if (
    typeof frequencyHz !== "number" ||
    !Number.isFinite(frequencyHz) ||
    frequencyHz <= 0
  ) {
    throw new RangeError(
      `Invalid frequency (${String(frequencyHz)}): expected positive Hz.`
    );
  }
  return 69 + 12 * Math.log2(frequencyHz / a4Hz);
}

export function applyCentsDetune(baseFrequencyHz, cents) {
  if (
    typeof baseFrequencyHz !== "number" ||
    !Number.isFinite(baseFrequencyHz) ||
    baseFrequencyHz <= 0
  ) {
    throw new RangeError("Base frequency must be positive Hz.");
  }
  const safeCents = clampNumber(cents, -1200, 1200, 0);
  return baseFrequencyHz * 2 ** (safeCents / 1200);
}

export function midiToNoteName(midiNote) {
  if (!Number.isInteger(midiNote) || midiNote < 0 || midiNote > 127) {
    throw new RangeError(
      `MIDI note ${String(midiNote)} must be an integer between 0 and 127.`
    );
  }
  const pitchClass = NOTE_NAMES[midiNote % 12];
  const octave = Math.floor(midiNote / 12) - 1;
  return `${pitchClass}${octave}`;
}

export function validateAdsrParams(params = {}) {
  return {
    attack: clampNumber(params.attack, 0.002, 4.0, DEFAULT_ADSR.attack),
    decay: clampNumber(params.decay, 0.005, 4.0, DEFAULT_ADSR.decay),
    sustain: clampNumber(params.sustain, 0.0, 1.0, DEFAULT_ADSR.sustain),
    release: clampNumber(params.release, 0.01, 6.0, DEFAULT_ADSR.release),
  };
}

export function validateSynthPatch(patch = {}) {
  const osc1Wave = VALID_WAVEFORMS.has(patch.osc1Wave)
    ? patch.osc1Wave
    : "sawtooth";
  const osc2Wave = VALID_WAVEFORMS.has(patch.osc2Wave)
    ? patch.osc2Wave
    : "triangle";
  const filterType = VALID_FILTER_TYPES.has(patch.filterType)
    ? patch.filterType
    : "lowpass";

  return {
    osc1Wave,
    osc2Wave,
    osc2DetuneCents: clampNumber(patch.osc2DetuneCents, -100, 100, 7),
    oscMix: clampNumber(patch.oscMix, 0, 1, 0.45),
    filterType,
    filterCutoffHz: clampNumber(patch.filterCutoffHz, 60, 16000, 2600),
    filterResonance: clampNumber(patch.filterResonance, 0.1, 20, 1.8),
    masterGain: clampNumber(patch.masterGain, 0, 0.9, 0.35),
    adsr: validateAdsrParams(patch.adsr || patch),
  };
}

export function computeEnvelopeSvgGeometry(adsrParams, options = {}) {
  const adsr = validateAdsrParams(adsrParams);
  const width = Math.max(120, Number(options.width ?? 420));
  const height = Math.max(60, Number(options.height ?? 160));
  const padX = Math.max(0, Number(options.paddingX ?? 16));
  const padY = Math.max(0, Number(options.paddingY ?? 16));

  const plotW = Math.max(20, width - padX * 2);
  const plotH = Math.max(20, height - padY * 2);
  const bottomY = padY + plotH;
  const topY = padY;

  const holdDuration = 0.35;
  const totalTime = Math.max(
    0.05,
    adsr.attack + adsr.decay + holdDuration + adsr.release
  );

  const attackX = padX + (adsr.attack / totalTime) * plotW;
  const decayX = attackX + (adsr.decay / totalTime) * plotW;
  const sustainEndX = decayX + (holdDuration / totalTime) * plotW;
  const releaseX = padX + plotW;
  const sustainY = bottomY - adsr.sustain * plotH;

  const points = [
    {
      stage: "start",
      x: Number(padX.toFixed(2)),
      y: Number(bottomY.toFixed(2)),
    },
    {
      stage: "attack",
      x: Number(attackX.toFixed(2)),
      y: Number(topY.toFixed(2)),
    },
    {
      stage: "decay",
      x: Number(decayX.toFixed(2)),
      y: Number(sustainY.toFixed(2)),
    },
    {
      stage: "sustain",
      x: Number(sustainEndX.toFixed(2)),
      y: Number(sustainY.toFixed(2)),
    },
    {
      stage: "release",
      x: Number(releaseX.toFixed(2)),
      y: Number(bottomY.toFixed(2)),
    },
  ];

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x} ${pt.y}`)
    .join(" ");

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${bottomY.toFixed(2)} L ${points[0].x} ${bottomY.toFixed(2)} Z`;

  return {
    width,
    height,
    points,
    linePath,
    areaPath,
    adsr,
  };
}

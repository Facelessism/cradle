export const VALID_ACTIVATIONS = new Set(["relu", "tanh", "sigmoid"]);

export function createSeededRng(seed = 42) {
    let state = (Number(seed) >>> 0) || 1;
    return function nextRandom() {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function activateScalar(z, activation) {
    if (activation === "relu") {
        return z > 0 ? z : 0;
    }
    if (activation === "tanh") {
        return Math.tanh(z);
    }
    const clamped = Math.max(-60, Math.min(60, z));
    return 1 / (1 + Math.exp(-clamped));
}

function activateDerivativeFromOutput(a, z, activation) {
    if (activation === "relu") {
        return z > 0 ? 1 : 0;
    }
    if (activation === "tanh") {
        return 1 - a * a;
    }
    return a * (1 - a);
}

export class MultiLayerPerceptron {
    constructor(options = {}) {
        const layerSizes = Array.isArray(options.layerSizes)
            ? options.layerSizes.map((n) => Math.floor(Number(n)))
            : [2, 8, 8, 1];

        if (layerSizes.length < 2 || layerSizes.some((n) => !Number.isInteger(n) || n < 1)) {
            throw new RangeError(
                "layerSizes must contain at least 2 positive integers (input and output dimensions)."
            );
        }

        const activation = String(options.activation || "tanh").toLowerCase();
        if (!VALID_ACTIVATIONS.has(activation)) {
            throw new Error(
                `Unsupported activation "${activation}". Allowed: relu, tanh, sigmoid.`
            );
        }

        this.layerSizes = layerSizes;
        this.activation = activation;
        this.learningRate = Math.max(1e-5, Number(options.learningRate ?? 0.05));
        this.l2Lambda = Math.max(0, Number(options.l2Lambda ?? 0.001));
        this.seed = Number(options.seed ?? 42);
        this.epoch = 0;

        this.weights = [];
        this.biases = [];
        this.initializeWeights(this.seed);
    }

    initializeWeights(seed = this.seed) {
        this.seed = seed;
        this.epoch = 0;
        const rng = createSeededRng(seed);
        this.weights = [];
        this.biases = [];

        for (let l = 0; l < this.layerSizes.length - 1; l += 1) {
            const fanIn = this.layerSizes[l];
            const fanOut = this.layerSizes[l + 1];
            const isOutputLayer = l === this.layerSizes.length - 2;
            const scale =
                !isOutputLayer && this.activation === "relu"
                    ? Math.sqrt(2 / fanIn)
                    : Math.sqrt(1 / fanIn);

            const weightMatrix = Array.from({ length: fanOut }, () =>
                Array.from({ length: fanIn }, () => (rng() * 2 - 1) * scale)
            );
            const biasVector = Array(fanOut).fill(0);

            this.weights.push(weightMatrix);
            this.biases.push(biasVector);
        }
    }

    forward(inputVector) {
        if (!Array.isArray(inputVector) || inputVector.length !== this.layerSizes[0]) {
            throw new RangeError(
                `Expected input vector of length ${this.layerSizes[0]}, got ${inputVector?.length}.`
            );
        }

        const activations = [inputVector.slice()];
        const preActivations = [null];
        let current = inputVector.slice();

        for (let l = 0; l < this.weights.length; l += 1) {
            const isOutputLayer = l === this.weights.length - 1;
            const layerAct = isOutputLayer ? "sigmoid" : this.activation;
            const wMat = this.weights[l];
            const bVec = this.biases[l];

            const zVec = new Array(wMat.length);
            const aVec = new Array(wMat.length);

            for (let j = 0; j < wMat.length; j += 1) {
                let sum = bVec[j];
                const row = wMat[j];
                for (let i = 0; i < row.length; i += 1) {
                    sum += row[i] * current[i];
                }
                zVec[j] = sum;
                aVec[j] = activateScalar(sum, layerAct);
            }

            preActivations.push(zVec);
            activations.push(aVec);
            current = aVec;
        }

        return {
            output: current,
            activations,
            preActivations,
        };
    }

    predict(inputVector) {
        return this.forward(inputVector).output[0];
    }

    trainBatch(dataset, options = {}) {
        if (!Array.isArray(dataset) || dataset.length === 0) {
            throw new Error("Training dataset must be a non-empty array.");
        }

        const lr =
            options.learningRate !== undefined
                ? Math.max(1e-5, Number(options.learningRate))
                : this.learningRate;
        const l2 =
            options.l2Lambda !== undefined
                ? Math.max(0, Number(options.l2Lambda))
                : this.l2Lambda;

        const numLayers = this.weights.length;
        const gradW = this.weights.map((mat) =>
            mat.map((row) => Array(row.length).fill(0))
        );
        const gradB = this.biases.map((vec) => Array(vec.length).fill(0));

        let totalBceLoss = 0;
        let correctCount = 0;

        for (const sample of dataset) {
            const target = Number(sample.label);
            const { output, activations, preActivations } = this.forward(sample.x);
            const pred = Math.max(1e-7, Math.min(1 - 1e-7, output[0]));

            totalBceLoss += -(
                target * Math.log(pred) +
                (1 - target) * Math.log(1 - pred)
            );
            if ((pred >= 0.5 ? 1 : 0) === target) {
                correctCount += 1;
            }

            let delta = [output[0] - target];

            for (let l = numLayers - 1; l >= 0; l -= 1) {
                const prevAct = activations[l];
                const wMat = this.weights[l];

                for (let j = 0; j < wMat.length; j += 1) {
                    gradB[l][j] += delta[j];
                    for (let i = 0; i < prevAct.length; i += 1) {
                        gradW[l][j][i] += delta[j] * prevAct[i];
                    }
                }

                if (l > 0) {
                    const prevZ = preActivations[l];
                    const nextDelta = Array(prevAct.length).fill(0);
                    for (let i = 0; i < prevAct.length; i += 1) {
                        let errSum = 0;
                        for (let j = 0; j < wMat.length; j += 1) {
                            errSum += wMat[j][i] * delta[j];
                        }
                        nextDelta[i] =
                            errSum *
                            activateDerivativeFromOutput(prevAct[i], prevZ[i], this.activation);
                    }
                    delta = nextDelta;
                }
            }
        }

        const invN = 1 / dataset.length;
        let weightSqSum = 0;

        for (let l = 0; l < numLayers; l += 1) {
            for (let j = 0; j < this.weights[l].length; j += 1) {
                this.biases[l][j] -= lr * (gradB[l][j] * invN);
                for (let i = 0; i < this.weights[l][j].length; i += 1) {
                    const w = this.weights[l][j][i];
                    weightSqSum += w * w;
                    const regularizedGrad = gradW[l][j][i] * invN + l2 * w;
                    this.weights[l][j][i] = w - lr * regularizedGrad;
                }
            }
        }

        this.epoch += 1;
        const regPenalty = 0.5 * l2 * weightSqSum;
        const loss = totalBceLoss * invN + regPenalty;
        const accuracy = correctCount / dataset.length;

        return {
            epoch: this.epoch,
            loss,
            accuracy,
        };
    }
}

export function generateSyntheticDataset(type = "xor", count = 160, seed = 101) {
    const rng = createSeededRng(seed);
    const samples = [];
    const n = Math.max(20, Math.floor(count));

    if (type === "clusters") {
        for (let i = 0; i < n; i += 1) {
            const label = i % 2;
            const cx = label === 0 ? -0.52 : 0.52;
            const cy = label === 0 ? -0.45 : 0.45;
            const x = cx + (rng() - 0.5) * 0.55;
            const y = cy + (rng() - 0.5) * 0.55;
            samples.push({ x: [x, y], label });
        }
        return samples;
    }

    if (type === "circle") {
        for (let i = 0; i < n; i += 1) {
            const angle = rng() * Math.PI * 2;
            const label = i % 2;
            const radius =
                label === 0 ? rng() * 0.42 : 0.62 + rng() * 0.32;
            samples.push({
                x: [Math.cos(angle) * radius, Math.sin(angle) * radius],
                label,
            });
        }
        return samples;
    }

    if (type === "spirals") {
        const half = Math.floor(n / 2);
        for (let cls = 0; cls < 2; cls += 1) {
            for (let i = 0; i < half; i += 1) {
                const ratio = i / half;
                const theta = ratio * 2.6 * Math.PI + cls * Math.PI;
                const radius = 0.12 + ratio * 0.82;
                const noiseX = (rng() - 0.5) * 0.08;
                const noiseY = (rng() - 0.5) * 0.08;
                samples.push({
                    x: [
                        Math.cos(theta) * radius + noiseX,
                        Math.sin(theta) * radius + noiseY,
                    ],
                    label: cls,
                });
            }
        }
        return samples;
    }

    for (let i = 0; i < n; i += 1) {
        const x = (rng() * 2 - 1) * 0.9;
        const y = (rng() * 2 - 1) * 0.9;
        const label = (x >= 0 && y >= 0) || (x < 0 && y < 0) ? 0 : 1;
        samples.push({ x: [x, y], label });
    }
    return samples;
}
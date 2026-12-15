export const ALGORITHM_META = Object.freeze({
    bubble: {
        id: "bubble",
        name: "Bubble Sort",
        timeComplexity: "O(n²)",
        spaceComplexity: "O(1)",
    },
    selection: {
        id: "selection",
        name: "Selection Sort",
        timeComplexity: "O(n²)",
        spaceComplexity: "O(1)",
    },
    insertion: {
        id: "insertion",
        name: "Insertion Sort",
        timeComplexity: "O(n²)",
        spaceComplexity: "O(1)",
    },
    merge: {
        id: "merge",
        name: "Merge Sort",
        timeComplexity: "O(n log n)",
        spaceComplexity: "O(n)",
    },
    quick: {
        id: "quick",
        name: "Quick Sort",
        timeComplexity: "O(n log n)",
        spaceComplexity: "O(log n)",
    },
    heap: {
        id: "heap",
        name: "Heap Sort",
        timeComplexity: "O(n log n)",
        spaceComplexity: "O(1)",
    },
});

function createSnapshot(array, comparing, swapping, sortedSet, comparisons, swaps) {
    return {
        array: array.slice(),
        comparing: comparing.slice(),
        swapping: swapping.slice(),
        sorted: [...sortedSet].sort((a, b) => a - b),
        comparisons,
        swaps,
    };
}

export function* bubbleSortGenerator(input) {
    const arr = input.slice();
    const n = arr.length;
    const sorted = new Set();
    let comparisons = 0;
    let swaps = 0;

    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);

    for (let i = 0; i < n; i += 1) {
        let swappedInPass = false;
        for (let j = 0; j < n - 1 - i; j += 1) {
            comparisons += 1;
            yield createSnapshot(arr, [j, j + 1], [], sorted, comparisons, swaps);

            if (arr[j] > arr[j + 1]) {
                const tmp = arr[j];
                arr[j] = arr[j + 1];
                arr[j + 1] = tmp;
                swaps += 1;
                swappedInPass = true;
                yield createSnapshot(arr, [], [j, j + 1], sorted, comparisons, swaps);
            }
        }
        sorted.add(n - 1 - i);
        if (!swappedInPass) {
            for (let k = 0; k < n - 1 - i; k += 1) {
                sorted.add(k);
            }
            break;
        }
    }

    for (let i = 0; i < n; i += 1) sorted.add(i);
    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);
}

export function* selectionSortGenerator(input) {
    const arr = input.slice();
    const n = arr.length;
    const sorted = new Set();
    let comparisons = 0;
    let swaps = 0;

    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);

    for (let i = 0; i < n; i += 1) {
        let minIdx = i;
        for (let j = i + 1; j < n; j += 1) {
            comparisons += 1;
            yield createSnapshot(arr, [minIdx, j], [], sorted, comparisons, swaps);
            if (arr[j] < arr[minIdx]) {
                minIdx = j;
            }
        }

        if (minIdx !== i) {
            const tmp = arr[i];
            arr[i] = arr[minIdx];
            arr[minIdx] = tmp;
            swaps += 1;
            yield createSnapshot(arr, [], [i, minIdx], sorted, comparisons, swaps);
        }

        sorted.add(i);
    }

    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);
}

export function* insertionSortGenerator(input) {
    const arr = input.slice();
    const n = arr.length;
    const sorted = new Set();
    let comparisons = 0;
    let swaps = 0;

    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);

    if (n > 0) {
        sorted.add(0);
    }

    for (let i = 1; i < n; i += 1) {
        let j = i;
        while (j > 0) {
            comparisons += 1;
            yield createSnapshot(arr, [j - 1, j], [], sorted, comparisons, swaps);
            if (arr[j - 1] > arr[j]) {
                const tmp = arr[j - 1];
                arr[j - 1] = arr[j];
                arr[j] = tmp;
                swaps += 1;
                yield createSnapshot(arr, [], [j - 1, j], sorted, comparisons, swaps);
                j -= 1;
            } else {
                break;
            }
        }
        for (let k = 0; k <= i; k += 1) {
            sorted.add(k);
        }
    }

    for (let i = 0; i < n; i += 1) sorted.add(i);
    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);
}

export function* mergeSortGenerator(input) {
    const arr = input.slice();
    const n = arr.length;
    const sorted = new Set();
    let comparisons = 0;
    let swaps = 0;

    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);

    function* mergeSortRange(left, right) {
        if (left >= right) {
            return;
        }

        const mid = Math.floor((left + right) / 2);
        yield* mergeSortRange(left, mid);
        yield* mergeSortRange(mid + 1, right);

        const leftSlice = arr.slice(left, mid + 1);
        const rightSlice = arr.slice(mid + 1, right + 1);
        let i = 0;
        let j = 0;
        let k = left;
        const isFinalMerge = left === 0 && right === n - 1;

        while (i < leftSlice.length && j < rightSlice.length) {
            comparisons += 1;
            yield createSnapshot(arr, [left + i, mid + 1 + j], [], sorted, comparisons, swaps);

            if (leftSlice[i] <= rightSlice[j]) {
                arr[k] = leftSlice[i];
                i += 1;
            } else {
                arr[k] = rightSlice[j];
                j += 1;
            }
            swaps += 1;
            if (isFinalMerge) sorted.add(k);
            yield createSnapshot(arr, [], [k], sorted, comparisons, swaps);
            k += 1;
        }

        while (i < leftSlice.length) {
            arr[k] = leftSlice[i];
            i += 1;
            swaps += 1;
            if (isFinalMerge) sorted.add(k);
            yield createSnapshot(arr, [], [k], sorted, comparisons, swaps);
            k += 1;
        }

        while (j < rightSlice.length) {
            arr[k] = rightSlice[j];
            j += 1;
            swaps += 1;
            if (isFinalMerge) sorted.add(k);
            yield createSnapshot(arr, [], [k], sorted, comparisons, swaps);
            k += 1;
        }
    }

    if (n > 0) {
        yield* mergeSortRange(0, n - 1);
    }

    for (let i = 0; i < n; i += 1) sorted.add(i);
    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);
}

export function* quickSortGenerator(input) {
    const arr = input.slice();
    const n = arr.length;
    const sorted = new Set();
    let comparisons = 0;
    let swaps = 0;

    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);

    function* quickSortRange(low, high) {
        if (low > high) return;
        if (low === high) {
            sorted.add(low);
            yield createSnapshot(arr, [], [], sorted, comparisons, swaps);
            return;
        }

        const pivotValue = arr[high];
        let storeIndex = low;

        for (let j = low; j < high; j += 1) {
            comparisons += 1;
            yield createSnapshot(arr, [j, high], [], sorted, comparisons, swaps);

            if (arr[j] < pivotValue) {
                if (storeIndex !== j) {
                    const tmp = arr[storeIndex];
                    arr[storeIndex] = arr[j];
                    arr[j] = tmp;
                    swaps += 1;
                    yield createSnapshot(arr, [], [storeIndex, j], sorted, comparisons, swaps);
                }
                storeIndex += 1;
            }
        }

        if (storeIndex !== high) {
            const tmp = arr[storeIndex];
            arr[storeIndex] = arr[high];
            arr[high] = tmp;
            swaps += 1;
            yield createSnapshot(arr, [], [storeIndex, high], sorted, comparisons, swaps);
        }

        sorted.add(storeIndex);
        yield createSnapshot(arr, [], [], sorted, comparisons, swaps);

        yield* quickSortRange(low, storeIndex - 1);
        yield* quickSortRange(storeIndex + 1, high);
    }

    if (n > 0) {
        yield* quickSortRange(0, n - 1);
    }

    for (let i = 0; i < n; i += 1) sorted.add(i);
    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);
}

export function* heapSortGenerator(input) {
    const arr = input.slice();
    const n = arr.length;
    const sorted = new Set();
    let comparisons = 0;
    let swaps = 0;

    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);

    function* heapify(heapSize, rootIdx) {
        let largest = rootIdx;
        const left = 2 * rootIdx + 1;
        const right = 2 * rootIdx + 2;

        if (left < heapSize) {
            comparisons += 1;
            yield createSnapshot(arr, [left, largest], [], sorted, comparisons, swaps);
            if (arr[left] > arr[largest]) {
                largest = left;
            }
        }

        if (right < heapSize) {
            comparisons += 1;
            yield createSnapshot(arr, [right, largest], [], sorted, comparisons, swaps);
            if (arr[right] > arr[largest]) {
                largest = right;
            }
        }

        if (largest !== rootIdx) {
            const tmp = arr[rootIdx];
            arr[rootIdx] = arr[largest];
            arr[largest] = tmp;
            swaps += 1;
            yield createSnapshot(arr, [], [rootIdx, largest], sorted, comparisons, swaps);
            yield* heapify(heapSize, largest);
        }
    }

    for (let i = Math.floor(n / 2) - 1; i >= 0; i -= 1) {
        yield* heapify(n, i);
    }

    for (let end = n - 1; end > 0; end -= 1) {
        const tmp = arr[0];
        arr[0] = arr[end];
        arr[end] = tmp;
        swaps += 1;
        sorted.add(end);
        yield createSnapshot(arr, [], [0, end], sorted, comparisons, swaps);
        yield* heapify(end, 0);
    }

    for (let i = 0; i < n; i += 1) sorted.add(i);
    yield createSnapshot(arr, [], [], sorted, comparisons, swaps);
}

const GENERATORS = Object.freeze({
    bubble: bubbleSortGenerator,
    selection: selectionSortGenerator,
    insertion: insertionSortGenerator,
    merge: mergeSortGenerator,
    quick: quickSortGenerator,
    heap: heapSortGenerator,
});

export function createSortingGenerator(algorithmId, input) {
    if (!Array.isArray(input)) {
        throw new TypeError("Input must be an array of numbers.");
    }
    const genFn = GENERATORS[algorithmId];
    if (!genFn) {
        throw new Error(`Unsupported sorting algorithm "${String(algorithmId)}".`);
    }
    return genFn(input);
}

export function buildFrameTimeline(algorithmId, input) {
    const generator = createSortingGenerator(algorithmId, input);
    const frames = [];
    for (const frame of generator) {
        frames.push(frame);
    }
    return frames;
}

export function generatePresetArray(size, distribution = "random", rng = Math.random) {
    const count = Math.max(4, Math.min(120, Math.floor(Number(size) || 24)));
    const values = Array.from({ length: count }, (_, idx) =>
        Math.round(((idx + 1) / count) * 95) + 5
    );

    if (distribution === "reversed") {
        return values.reverse();
    }

    if (distribution === "nearly-sorted") {
        const swapPairs = Math.max(1, Math.floor(count / 8));
        for (let s = 0; s < swapPairs; s += 1) {
            const i = Math.floor(rng() * (count - 1));
            const tmp = values[i];
            values[i] = values[i + 1];
            values[i + 1] = tmp;
        }
        return values;
    }

    for (let i = count - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = values[i];
        values[i] = values[j];
        values[j] = tmp;
    }
    return values;
}
export const ALGORITHMS = Object.freeze([
    { id: "bubble", name: "Bubble Sort", complexity: "O(n²)" },
    { id: "insertion", name: "Insertion Sort", complexity: "O(n²)" },
    { id: "merge", name: "Merge Sort", complexity: "O(n log n)" },
    { id: "quick", name: "Quick Sort", complexity: "O(n log n) avg" },
]);

export function createDataset(size = 28, distribution = "random", seed = 1337) {
    const count = Math.max(6, Math.min(80, Math.floor(Number(size) || 28)));
    const arr = Array.from({ length: count }, (_, i) => i + 1);

    let state = seed >>> 0;
    const rand = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };

    if (distribution === "reversed") {
        return arr.reverse();
    }

    if (distribution === "nearly-sorted") {
        const swaps = Math.max(2, Math.floor(count * 0.12));
        for (let i = 0; i < swaps; i += 1) {
            const a = Math.floor(rand() * (count - 1));
            const b = Math.min(count - 1, a + 1 + Math.floor(rand() * 3));
            const tmp = arr[a];
            arr[a] = arr[b];
            arr[b] = tmp;
        }
        return arr;
    }

    for (let i = arr.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
    return arr;
}

export function traceBubbleSort(input) {
    const arr = input.slice();
    const steps = [];
    let comparisons = 0;
    let swaps = 0;

    for (let i = 0; i < arr.length - 1; i += 1) {
        let swapped = false;
        for (let j = 0; j < arr.length - 1 - i; j += 1) {
            comparisons += 1;
            steps.push({
                type: "compare",
                indices: [j, j + 1],
                values: null,
                comparisons,
                swaps,
            });
            if (arr[j] > arr[j + 1]) {
                const tmp = arr[j];
                arr[j] = arr[j + 1];
                arr[j + 1] = tmp;
                swaps += 1;
                swapped = true;
                steps.push({
                    type: "swap",
                    indices: [j, j + 1],
                    values: [arr[j], arr[j + 1]],
                    comparisons,
                    swaps,
                });
            }
        }
        if (!swapped) break;
    }

    return { id: "bubble", sorted: arr, steps, comparisons, swaps };
}

export function traceInsertionSort(input) {
    const arr = input.slice();
    const steps = [];
    let comparisons = 0;
    let swaps = 0;

    for (let i = 1; i < arr.length; i += 1) {
        const key = arr[i];
        let j = i - 1;
        while (j >= 0) {
            comparisons += 1;
            steps.push({
                type: "compare",
                indices: [j, j + 1],
                values: null,
                comparisons,
                swaps,
            });
            if (arr[j] > key) {
                arr[j + 1] = arr[j];
                swaps += 1;
                steps.push({
                    type: "write",
                    indices: [j + 1],
                    values: [arr[j + 1]],
                    comparisons,
                    swaps,
                });
                j -= 1;
            } else {
                break;
            }
        }
        arr[j + 1] = key;
        swaps += 1;
        steps.push({
            type: "write",
            indices: [j + 1],
            values: [key],
            comparisons,
            swaps,
        });
    }

    return { id: "insertion", sorted: arr, steps, comparisons, swaps };
}

export function traceMergeSort(input) {
    const arr = input.slice();
    const aux = input.slice();
    const steps = [];
    let comparisons = 0;
    let swaps = 0;

    function merge(lo, mid, hi) {
        for (let k = lo; k <= hi; k += 1) aux[k] = arr[k];
        let i = lo;
        let j = mid + 1;

        for (let k = lo; k <= hi; k += 1) {
            if (i > mid) {
                arr[k] = aux[j++];
                swaps += 1;
                steps.push({
                    type: "write",
                    indices: [k],
                    values: [arr[k]],
                    comparisons,
                    swaps,
                });
            } else if (j > hi) {
                arr[k] = aux[i++];
                swaps += 1;
                steps.push({
                    type: "write",
                    indices: [k],
                    values: [arr[k]],
                    comparisons,
                    swaps,
                });
            } else {
                comparisons += 1;
                steps.push({
                    type: "compare",
                    indices: [i, j],
                    values: null,
                    comparisons,
                    swaps,
                });
                if (aux[j] < aux[i]) {
                    arr[k] = aux[j++];
                } else {
                    arr[k] = aux[i++];
                }
                swaps += 1;
                steps.push({
                    type: "write",
                    indices: [k],
                    values: [arr[k]],
                    comparisons,
                    swaps,
                });
            }
        }
    }

    function sort(lo, hi) {
        if (lo >= hi) return;
        const mid = (lo + hi) >> 1;
        sort(lo, mid);
        sort(mid + 1, hi);
        merge(lo, mid, hi);
    }

    sort(0, arr.length - 1);
    return { id: "merge", sorted: arr, steps, comparisons, swaps };
}

export function traceQuickSort(input) {
    const arr = input.slice();
    const steps = [];
    let comparisons = 0;
    let swaps = 0;

    function swap(i, j) {
        if (i === j) return;
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
        swaps += 1;
        steps.push({
            type: "swap",
            indices: [i, j],
            values: [arr[i], arr[j]],
            comparisons,
            swaps,
        });
    }

    function partition(lo, hi) {
        const mid = (lo + hi) >> 1;
        swap(mid, hi);
        const pivot = arr[hi];
        let i = lo;

        for (let j = lo; j < hi; j += 1) {
            comparisons += 1;
            steps.push({
                type: "compare",
                indices: [j, hi],
                values: null,
                comparisons,
                swaps,
            });
            if (arr[j] < pivot) {
                swap(i, j);
                i += 1;
            }
        }
        swap(i, hi);
        return i;
    }

    function sort(lo, hi) {
        if (lo >= hi) return;
        const p = partition(lo, hi);
        sort(lo, p - 1);
        sort(p + 1, hi);
    }

    sort(0, arr.length - 1);
    return { id: "quick", sorted: arr, steps, comparisons, swaps };
}

export function runSortingTrace(algorithmId, input) {
    switch (algorithmId) {
        case "bubble":
            return traceBubbleSort(input);
        case "insertion":
            return traceInsertionSort(input);
        case "merge":
            return traceMergeSort(input);
        case "quick":
            return traceQuickSort(input);
        default:
            throw new Error(`Unknown sorting algorithm "${algorithmId}".`);
    }
}

export function isSortedAscending(arr) {
    for (let i = 1; i < arr.length; i += 1) {
        if (arr[i] < arr[i - 1]) return false;
    }
    return true;
}
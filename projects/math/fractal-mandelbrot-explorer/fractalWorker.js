import { renderScanlineBand } from "./fractalMath.js";

let activeJobId = 0;

self.addEventListener("message", (event) => {
    const message = event.data;
    if (!message || message.type !== "render") {
        return;
    }

    const {
        jobId,
        width,
        height,
        viewport,
        maxIterations,
        mode,
        juliaRe,
        juliaIm,
        palette,
        bandHeight = 24,
    } = message;

    activeJobId = jobId;

    for (let startY = 0; startY < height; startY += bandHeight) {
        if (activeJobId !== jobId) {
            return;
        }

        const endY = Math.min(height, startY + bandHeight);
        const rgba = renderScanlineBand({
            width,
            height,
            startY,
            endY,
            viewport,
            maxIterations,
            mode,
            juliaRe,
            juliaIm,
            palette,
        });

        self.postMessage(
            {
                type: "band",
                jobId,
                startY,
                endY,
                width,
                buffer: rgba.buffer,
                done: endY >= height,
            },
            [rgba.buffer]
        );
    }
});
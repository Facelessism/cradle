import {
    PRESET_MAPS,
    WALL_PALETTE,
    cloneGrid,
    castFrameRays,
    projectColumnHeight,
    movePlayerWithCollision,
    computeWallShadeColor,
} from "./raycasterEngine.js";

function init() {
    const viewportCanvas = document.getElementById("viewport-canvas");
    const minimapCanvas = document.getElementById("minimap-canvas");
    const telemetryBadge = document.getElementById("telemetry-badge");
    const mapSelect = document.getElementById("map-select");
    const fovRange = document.getElementById("fov-range");
    const fovVal = document.getElementById("fov-val");
    const fogRange = document.getElementById("fog-range");
    const fogVal = document.getElementById("fog-val");
    const fisheyeToggle = document.getElementById("fisheye-toggle");
    const raysToggle = document.getElementById("rays-toggle");
    const resetBtn = document.getElementById("reset-btn");
    const actionBtns = document.querySelectorAll(".chip[data-action]");

    if (!viewportCanvas || !minimapCanvas) return;
    const viewCtx = viewportCanvas.getContext("2d");
    const miniCtx = minimapCanvas.getContext("2d");
    if (!viewCtx || !miniCtx) return;

    let activeMapKey = "corridor";
    let grid = cloneGrid(PRESET_MAPS[activeMapKey].grid);
    let player = { ...PRESET_MAPS[activeMapKey].spawn };
    const pressedKeys = new Set();

    function loadMap(key) {
        const preset = PRESET_MAPS[key];
        if (!preset) return;
        activeMapKey = key;
        grid = cloneGrid(preset.grid);
        player = { ...preset.spawn };
    }

    function renderFrame() {
        const width = viewportCanvas.width;
        const height = viewportCanvas.height;
        const fovDeg = Number(fovRange?.value ?? 60);
        const fovRad = (fovDeg * Math.PI) / 180;
        const fogDepth = Number(fogRange?.value ?? 10);
        const applyFisheyeFix = Boolean(fisheyeToggle?.checked);
        const showRays = Boolean(raysToggle?.checked);

        if (fovVal) fovVal.textContent = `${fovDeg}°`;
        if (fogVal) fogVal.textContent = fogDepth.toFixed(1);

        const ceilGrad = viewCtx.createLinearGradient(0, 0, 0, height / 2);
        ceilGrad.addColorStop(0, "#05070d");
        ceilGrad.addColorStop(1, "#0f172a");
        viewCtx.fillStyle = ceilGrad;
        viewCtx.fillRect(0, 0, width, height / 2);

        const floorGrad = viewCtx.createLinearGradient(0, height / 2, 0, height);
        floorGrad.addColorStop(0, "#0f172a");
        floorGrad.addColorStop(1, "#1e293b");
        viewCtx.fillStyle = floorGrad;
        viewCtx.fillRect(0, height / 2, width, height / 2);

        const rays = castFrameRays(grid, player, width, fovRad);
        for (let x = 0; x < rays.length; x += 1) {
            const ray = rays[x];
            const dist = applyFisheyeFix ? ray.correctedDistance : ray.rawDistance;
            const { drawStart, drawEnd } = projectColumnHeight(dist, height, 1.0);
            viewCtx.fillStyle = computeWallShadeColor(ray.wallType, ray.side, dist, fogDepth);
            viewCtx.fillRect(x, drawStart, 1, Math.max(1, drawEnd - drawStart + 1));
        }

        const mw = minimapCanvas.width;
        const mh = minimapCanvas.height;
        const rows = grid.length;
        const cols = grid[0].length;
        const cellW = mw / cols;
        const cellH = mh / rows;

        miniCtx.fillStyle = "#090e1c";
        miniCtx.fillRect(0, 0, mw, mh);

        for (let r = 0; r < rows; r += 1) {
            for (let c = 0; c < cols; c += 1) {
                const val = grid[r][c];
                if (val > 0) {
                    const rgb = WALL_PALETTE[val] || WALL_PALETTE[1];
                    miniCtx.fillStyle = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
                    miniCtx.fillRect(c * cellW + 1, r * cellH + 1, cellW - 2, cellH - 2);
                } else {
                    miniCtx.strokeStyle = "rgba(148, 163, 184, 0.14)";
                    miniCtx.strokeRect(c * cellW, r * cellH, cellW, cellH);
                }
            }
        }

        if (showRays) {
            miniCtx.strokeStyle = "rgba(56, 189, 248, 0.25)";
            miniCtx.lineWidth = 1;
            for (let i = 0; i < rays.length; i += 16) {
                const ray = rays[i];
                miniCtx.beginPath();
                miniCtx.moveTo(player.x * cellW, player.y * cellH);
                miniCtx.lineTo(ray.hitX * cellW, ray.hitY * cellH);
                miniCtx.stroke();
            }
        }

        miniCtx.fillStyle = "#facc15";
        miniCtx.beginPath();
        miniCtx.arc(player.x * cellW, player.y * cellH, 4.5, 0, Math.PI * 2);
        miniCtx.fill();

        if (telemetryBadge) {
            const deg = (((player.angle * 180) / Math.PI) % 360 + 360) % 360;
            telemetryBadge.textContent = `x: ${player.x.toFixed(2)} • y: ${player.y.toFixed(2)} • ${deg.toFixed(0)}°`;
        }
    }

    function stepInput() {
        const moveSpeed = 0.065;
        const rotSpeed = 0.045;
        let forward = 0;
        let strafe = 0;

        if (pressedKeys.has("w") || pressedKeys.has("arrowup")) forward += moveSpeed;
        if (pressedKeys.has("s") || pressedKeys.has("arrowdown")) forward -= moveSpeed;
        if (pressedKeys.has("a")) strafe -= moveSpeed;
        if (pressedKeys.has("d")) strafe += moveSpeed;
        if (pressedKeys.has("arrowleft") || pressedKeys.has("q")) player.angle -= rotSpeed;
        if (pressedKeys.has("arrowright") || pressedKeys.has("e")) player.angle += rotSpeed;

        if (forward !== 0 || strafe !== 0) {
            player = movePlayerWithCollision(grid, player, forward, strafe);
        }

        renderFrame();
        requestAnimationFrame(stepInput);
    }

    window.addEventListener("keydown", (e) => {
        const k = e.key.toLowerCase();
        if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d", "q", "e"].includes(k)) {
            if (k.startsWith("arrow")) e.preventDefault();
            pressedKeys.add(k);
        }
    });

    window.addEventListener("keyup", (e) => {
        pressedKeys.delete(e.key.toLowerCase());
    });

    actionBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
            const action = btn.dataset.action;
            if (action === "forward") player = movePlayerWithCollision(grid, player, 0.35, 0);
            else if (action === "back") player = movePlayerWithCollision(grid, player, -0.35, 0);
            else if (action === "left") player.angle -= 0.25;
            else if (action === "right") player.angle += 0.25;
            renderFrame();
        });
    });

    minimapCanvas.addEventListener("click", (e) => {
        const rect = minimapCanvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * grid[0].length;
        const y = ((e.clientY - rect.top) / rect.height) * grid.length;
        const gx = Math.floor(x);
        const gy = Math.floor(y);

        if (gy <= 0 || gy >= grid.length - 1 || gx <= 0 || gx >= grid[0].length - 1) return;
        if (Math.floor(player.x) === gx && Math.floor(player.y) === gy) return;
        grid[gy][gx] = grid[gy][gx] > 0 ? 0 : 2;
        renderFrame();
    });

    mapSelect?.addEventListener("change", () => loadMap(mapSelect.value));
    resetBtn?.addEventListener("click", () => loadMap(activeMapKey));

    requestAnimationFrame(stepInput);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
} else {
    init();
}
export const PRESET_MAPS = Object.freeze({
    corridor: {
        name: "Central Vault (10×10)",
        spawn: { x: 1.5, y: 1.5, angle: 0.25 },
        grid: [
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
            [1, 0, 0, 0, 0, 0, 2, 0, 0, 1],
            [1, 0, 3, 3, 0, 0, 2, 0, 0, 1],
            [1, 0, 3, 0, 0, 0, 0, 0, 4, 1],
            [1, 0, 0, 0, 2, 0, 0, 0, 4, 1],
            [1, 0, 0, 0, 2, 0, 3, 0, 0, 1],
            [1, 4, 0, 0, 0, 0, 3, 0, 0, 1],
            [1, 4, 0, 2, 2, 0, 0, 0, 0, 1],
            [1, 0, 0, 0, 0, 0, 0, 4, 0, 1],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        ],
    },
    pillars: {
        name: "Symmetry Pillars (10×10)",
        spawn: { x: 5.0, y: 5.0, angle: 0 },
        grid: [
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 0, 2, 0, 0, 0, 0, 3, 0, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 0, 4, 0, 0, 0, 0, 2, 0, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        ],
    },
});

export const WALL_PALETTE = Object.freeze({
    1: [100, 116, 139],
    2: [56, 189, 248],
    3: [244, 63, 94],
    4: [16, 185, 129],
});

export function cloneGrid(grid) {
    return grid.map((row) => row.slice());
}

export function isWallAt(grid, x, y) {
    const gx = Math.floor(x);
    const gy = Math.floor(y);
    if (gy < 0 || gy >= grid.length || gx < 0 || gx >= grid[0].length) {
        return true;
    }
    return grid[gy][gx] > 0;
}

export function correctFisheyeDistance(rawDistance, rayAngle, playerAngle) {
    const delta = rayAngle - playerAngle;
    const corrected = rawDistance * Math.cos(delta);
    return Math.max(0.0001, corrected);
}

export function projectColumnHeight(perpDistance, viewportHeight, wallScale = 1) {
    const safeDist = Math.max(0.0001, Number(perpDistance));
    const rawHeight = (viewportHeight / safeDist) * wallScale;
    const drawStart = Math.max(0, Math.floor((viewportHeight - rawHeight) / 2));
    const drawEnd = Math.min(viewportHeight - 1, Math.floor((viewportHeight + rawHeight) / 2));
    return {
        lineHeight: rawHeight,
        drawStart,
        drawEnd,
    };
}

export function castRayDDA(grid, originX, originY, rayDirX, rayDirY, maxSteps = 64) {
    let mapX = Math.floor(originX);
    let mapY = Math.floor(originY);

    const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
    const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

    let stepX = 0;
    let stepY = 0;
    let sideDistX = 0;
    let sideDistY = 0;

    if (rayDirX < 0) {
        stepX = -1;
        sideDistX = (originX - mapX) * deltaDistX;
    } else {
        stepX = 1;
        sideDistX = (mapX + 1.0 - originX) * deltaDistX;
    }

    if (rayDirY < 0) {
        stepY = -1;
        sideDistY = (originY - mapY) * deltaDistY;
    } else {
        stepY = 1;
        sideDistY = (mapY + 1.0 - originY) * deltaDistY;
    }

    let hit = false;
    let side = 0;
    let wallType = 0;
    let steps = 0;

    while (!hit && steps < maxSteps) {
        steps += 1;
        if (sideDistX < sideDistY) {
            sideDistX += deltaDistX;
            mapX += stepX;
            side = 0;
        } else {
            sideDistY += deltaDistY;
            mapY += stepY;
            side = 1;
        }

        if (mapY < 0 || mapY >= grid.length || mapX < 0 || mapX >= grid[0].length) {
            hit = true;
            wallType = 1;
            break;
        }

        if (grid[mapY][mapX] > 0) {
            hit = true;
            wallType = grid[mapY][mapX];
        }
    }

    const rawPerpDist =
        side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
    const safeDist = Math.max(0.0001, rawPerpDist);
    const hitX = originX + rayDirX * safeDist;
    const hitY = originY + rayDirY * safeDist;
    const euclidDist = Math.hypot(hitX - originX, hitY - originY);

    return {
        hit,
        wallType,
        side,
        mapX,
        mapY,
        hitX,
        hitY,
        rawDistance: euclidDist,
        perpDistance: safeDist,
        steps,
    };
}

export function castFrameRays(grid, player, rayCount, fovRadians = Math.PI / 3) {
    const rays = new Array(rayCount);
    const startAngle = player.angle - fovRadians / 2;
    const stepAngle = fovRadians / Math.max(1, rayCount - 1);

    for (let i = 0; i < rayCount; i += 1) {
        const rayAngle = startAngle + i * stepAngle;
        const dirX = Math.cos(rayAngle);
        const dirY = Math.sin(rayAngle);
        const hit = castRayDDA(grid, player.x, player.y, dirX, dirY);
        const correctedDist = correctFisheyeDistance(hit.rawDistance, rayAngle, player.angle);
        rays[i] = {
            column: i,
            rayAngle,
            ...hit,
            correctedDistance: correctedDist,
        };
    }
    return rays;
}

export function movePlayerWithCollision(grid, player, forwardDelta, strafeDelta, radius = 0.22) {
    const moveX =
        Math.cos(player.angle) * forwardDelta +
        Math.cos(player.angle + Math.PI / 2) * strafeDelta;
    const moveY =
        Math.sin(player.angle) * forwardDelta +
        Math.sin(player.angle + Math.PI / 2) * strafeDelta;

    let nextX = player.x + moveX;
    let nextY = player.y;
    if (
        isWallAt(grid, nextX - radius, nextY - radius) ||
        isWallAt(grid, nextX + radius, nextY - radius) ||
        isWallAt(grid, nextX - radius, nextY + radius) ||
        isWallAt(grid, nextX + radius, nextY + radius)
    ) {
        nextX = player.x;
    }

    nextY = player.y + moveY;
    if (
        isWallAt(grid, nextX - radius, nextY - radius) ||
        isWallAt(grid, nextX + radius, nextY - radius) ||
        isWallAt(grid, nextX - radius, nextY + radius) ||
        isWallAt(grid, nextX + radius, nextY + radius)
    ) {
        nextY = player.y;
    }

    return {
        x: nextX,
        y: nextY,
        angle: player.angle,
    };
}

export function computeWallShadeColor(wallType, side, distance, fogDepth = 10) {
    const base = WALL_PALETTE[wallType] || WALL_PALETTE[1];
    const sideFactor = side === 1 ? 0.72 : 1.0;
    const atten = Math.max(0.18, 1 - distance / Math.max(1, fogDepth));
    const factor = sideFactor * atten;
    const r = Math.round(base[0] * factor);
    const g = Math.round(base[1] * factor);
    const b = Math.round(base[2] * factor);
    return `rgb(${r}, ${g}, ${b})`;
}
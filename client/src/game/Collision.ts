import { TILE_SIZE } from "@deeprift/shared";
import type { CaveGrid } from "./CaveGrid";

export function moveCircleWithGridCollision(
    x: number,
    y: number,
    dx: number,
    dy: number,
    radius: number,
    grid: CaveGrid
): {x: number; y: number}{
    let nextX = x + dx;
    let nextY = y;
    ({x: nextX, y: nextY} = resolveGridOverlaps(nextX, nextY, radius, grid));
    nextY += dy;
    ({ x: nextX, y: nextY } = resolveGridOverlaps(nextX, nextY, radius, grid));

    return {x: nextX, y: nextY}
}

function resolveGridOverlaps(
    cx: number,
    cy: number,
    radius: number,
    grid: CaveGrid
): { x: number; y: number } {
    let x = cx;
    let y = cy;

    const minGx = Math.floor((x - radius) / TILE_SIZE);
    const maxGx = Math.floor((x + radius) / TILE_SIZE);
    const minGy = Math.floor((y - radius) / TILE_SIZE);
    const maxGy = Math.floor((y + radius) / TILE_SIZE);

    for (let gy = minGy; gy <= maxGy; gy++) {
    for (let gx = minGx; gx <= maxGx; gx++) {
        if (!grid.isSolid(gx, gy)) continue;

        const left = gx * TILE_SIZE;
        const right = left + TILE_SIZE;
        const top = gy * TILE_SIZE;
        const bottom = top + TILE_SIZE;

        // Closest point on the tile AABB to the circle center
        const closestX = Math.max(left, Math.min(x, right));
        const closestY = Math.max(top, Math.min(y, bottom));

        const distX = x - closestX;
        const distY = y - closestY;
        const distSq = distX * distX + distY * distY;

        if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
            const overlap = radius - dist;
            x += (distX / dist) * overlap;
            y += (distY / dist) * overlap;
        }
        }
    }
    }

    return { x, y };
}
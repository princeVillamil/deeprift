export const TICK_RATE_HZ = 20;
export const TICK_MS = 1000 / TICK_RATE_HZ; // 50ms

export const TILE_SIZE = 32;
export const GRID_WIDTH = 40; // 1280px total world width
export const GRID_HEIGHT = 30; // 960px total world hight

export const PLAYER_RADIUS = 12;
export const PLAYER_SPEED = 180; // p per second
export const PLAYER_MAX_HP = 100;

export const TILE_TYPE = {
    EMPTY: 0,
    ROCK: 1,
    ORE: 2,
} as const;

export type TileType = (typeof TILE_TYPE)[keyof typeof TILE_TYPE]
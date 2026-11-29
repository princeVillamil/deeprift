import type { TileType } from "./constants.js";

export interface Vec2{
    x: number;
    y: number;
}

export interface Tile {
    gx: number;
    gy: number;
    type: TileType;
    hp: number
    maxHp: number;

}

export interface Player{
    id: string;
    name: string;
    x: number;
    y: number;
    aimAngle: number;
    hp: number;
    maxHp: number;
}

export interface Bullet {
    id: string;
    ownerId: string;
    x: number;
    y: number;
    vx: number;
    vy: number;
}

export type MonsterState = 'IDLE' | 'CHASE' | 'ATTACK';

export interface Monster {
    id: string;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    state: MonsterState
}

/** Messages sent from Client -> Server (inputs/intents only) */
export type ClientMessage =
    | { type: 'JOIN'; name: string }
    | { type: 'MOVE'; seq: number; dx: number; dy: number }
    | { type: 'AIM'; angle: number }
    | { type: 'SHOOT' }
    | { type: 'MINE' };

/** Full state snapshot broadcast from Server -> Clients at 20Hz */
export interface ServerSnapshot {
    type: 'SNAPSHOT';
    tick: number;
    serverTime: number;
    players: Player[];
    bullets: Bullet[];
    monsters: Monster[];
}

/** Messages sent from Server -> Client */
export type ServerMessage =
    | {
        type: 'WELCOME'; 
        playerId: string; 
        gridWidth: number; 
        gridHeight: number; tiles: Tile[];
    }
    | ServerSnapshot
    | {
        type: 'TILE_UPDATE';
        gx: number;
        gy: number;
        typeId: TileType;
        hp: number;
    };

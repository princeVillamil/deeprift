import { PLAYER_MAX_HP, PLAYER_RADIUS, PLAYER_SPEED, TILE_SIZE, type ClientMessage, type Player, type ServerSnapshot, type Tile } from "@deeprift/shared";

import { CaveGrid } from "./CaveGrid.js";
import { moveCircleWithGridCollision } from "./CollisionSystem.js";

interface ServerPlayer {
    id: string;
    name: string;
    x: number;
    y: number;
    aimAngle: number;
    hp: number;
    maxHp: number;
    moveX: number;
    moveY: number;
    lastSeq: number;
}

interface QueuedInput{
    playerId: string;
    message: ClientMessage;
}

export class World{
    readonly grid = new CaveGrid();
    private players = new Map<string, ServerPlayer>()
    private inputQueue: QueuedInput[] = []
    private tickCount = 0

    addPlayer(id: string, rawName: string): Player {
        const name = rawName.trim().slice(0,16) || 'Miner';
        const centerX = (Math.floor(this.grid.width / 2) + 0.5) * TILE_SIZE
        const centerY = (Math.floor(this.grid.height / 2) + 0.5) * TILE_SIZE

        // Slight jitter inside the safe center tile so spwaning players dont stack identically
        const offsetX = (Math.random() - 0.5) * TILE_SIZE
        const offsetY = (Math.random() - 0.5) * TILE_SIZE

        const player: ServerPlayer = {
            id,
            name,
            x: centerX + offsetX,
            y: centerY + offsetY,
            aimAngle: 0,
            hp: PLAYER_MAX_HP,
            maxHp: PLAYER_MAX_HP,
            moveX: 0,
            moveY: 0,
            lastSeq: 0

        }
        this.players.set(id, player)
        return this.toPublicPlayer(player)
    }

    removePlayer(id: string): void{
        this.players.delete(id)
    }

    queueInput(playerId: string, message: ClientMessage): void {
        this.inputQueue.push({playerId, message})
    }

    tick(dtSeconds: number): void{
        this.tickCount += 1
        this.processInputs()

        for (const player of this.players.values()){
            if (player.moveX === 0 && player.moveY === 0) continue;

            const moved = moveCircleWithGridCollision(
                player.x,
                player.y,
                player.moveX * PLAYER_SPEED * dtSeconds,
                player.moveY * PLAYER_SPEED * dtSeconds,
                PLAYER_RADIUS,
                this.grid
            )
            player.x = moved.x;
            player.y = moved.y
        }
    }

    private processInputs(): void {
        // Drain queue sequentially so allintents in this 50ms window resolve deterministically
        const batch = this.inputQueue;
        this.inputQueue = []

        for (const {playerId, message} of batch){
            const player = this.players.get(playerId)
            if(!player) continue

            switch (message.type){
                case 'MOVE': {
                    if (!Number.isFinite(message.dx) || !Number.isFinite(message.dy)) break;
                    if (message.seq <= player.lastSeq) break; // Ignore stale/out-of-order packets

                    player.lastSeq = message.seq;
                    let dx = message.dx;
                    let dy = message.dy;
                    const len = Math.hypot(dx, dy);
                    if (len > 1) {
                        dx /= len;
                        dy /= len;
                    }
                    player.moveX = dx;
                    player.moveY = dy;
                    break;
                }
                case 'AIM': {
                    if (!Number.isFinite(message.angle)) break;
                    player.aimAngle = message.angle;
                    break;
                }
                default:
                    // SHOOT and MINE will be handled on Day 3
                    break;
            }

        }
    }

    getTilesSnapshot(): Tile[]{
        return this.grid.getTiles().map((t)=>({ ...t }))
    }

    getSnapshot(): ServerSnapshot{
        const players: Player[] = []
        for (const player of this.players.values()){
            players.push(this.toPublicPlayer(player))
        }

        return {
            type: 'SNAPSHOT',
            tick: this.tickCount,
            serverTime: Date.now(),
            players,
            bullets: [],
            monsters: []
        }
    }

    private toPublicPlayer(p: ServerPlayer): Player {
        return {
            id: p.id,
            name: p.name,
            x: p.x,
            y: p.y,
            aimAngle: p.aimAngle,
            hp: p.hp,
            maxHp: p.maxHp
        }
    }

}
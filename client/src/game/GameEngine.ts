import {
    GRID_HEIGHT,
    GRID_WIDTH,
    PLAYER_RADIUS,
    TILE_SIZE,
    TILE_TYPE,
    type Player,
    type ServerMessage,
} from '@deeprift/shared';
import { CaveGrid } from './CaveGrid';
import { InputManager } from './InputManager';
import { SocketClient } from '../net/SocketClient';

const AIM_SEND_INTERVAL_MS = 50; // 20Hz cap

export class GameEngine {
    private ctx: CanvasRenderingContext2D;
    private rafId: number | null = null;
    private lastTime = 0;

    private grid = new CaveGrid();
    private input: InputManager;
    private socket = new SocketClient();

    private myPlayerId: string | null = null;
    private players: Player[] = [];

    private moveSeq = 0;
    private lastDx = 0;
    private lastDy = 0;
    private lastAimAngle = 0;
    private lastAimSentAt = 0;

    constructor(
    private canvas: HTMLCanvasElement,
    private onStatusChange?: (status: string) => void
    ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
    this.input = new InputManager(canvas);
    }

    start(): void {
    if (this.rafId !== null) return;

    const wsUrl = `ws://${window.location.hostname}:3001`;
    const name = `Miner-${Math.floor(100 + Math.random() * 900)}`;

    this.socket.connect(wsUrl, name, {
        onMessage: this.handleServerMessage,
        onStatusChange: this.onStatusChange,
    });

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
    }

    destroy(): void {
    if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
    }
    this.input.destroy();
    this.socket.disconnect();
    }

    private handleServerMessage = (msg: ServerMessage): void => {
    switch (msg.type) {
        case 'WELCOME':
        this.myPlayerId = msg.playerId;
        this.grid.loadTiles(msg.tiles, msg.gridWidth, msg.gridHeight);
        break;
        case 'SNAPSHOT':
        this.players = msg.players;
        break;
        case 'TILE_UPDATE': {
        const tile = this.grid.getTile(msg.gx, msg.gy);
        if (tile) {
            tile.type = msg.typeId;
            tile.hp = msg.hp;
        }
        break;
        }
    }
    };

    private getMyPlayer(): Player | undefined {
    if (!this.myPlayerId) return undefined;
    return this.players.find((p) => p.id === this.myPlayerId);
    }

    private getCameraOffset(): { camX: number; camY: number } {
    const me = this.getMyPlayer();
    const focusX = me ? me.x : (GRID_WIDTH / 2) * TILE_SIZE;
    const focusY = me ? me.y : (GRID_HEIGHT / 2) * TILE_SIZE;
    return {
        camX: focusX - this.canvas.width / 2,
        camY: focusY - this.canvas.height / 2,
    };
    }

    private loop = (now: number): void => {
    this.update(now);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
    };

    private update(now: number): void {
    const me = this.getMyPlayer();
    if (!me) return;

    // 1. Send MOVE only when direction changes
    const { dx, dy } = this.input.getMoveVector();
    if (dx !== this.lastDx || dy !== this.lastDy) {
        this.lastDx = dx;
        this.lastDy = dy;
        this.moveSeq += 1;
        this.socket.send({ type: 'MOVE', seq: this.moveSeq, dx, dy });
    }

    // 2. Compute aim angle relative to authoritative player position, throttled to 20Hz
    const { camX, camY } = this.getCameraOffset();
    const worldMouseX = this.input.mouseX + camX;
    const worldMouseY = this.input.mouseY + camY;
    const angle = Math.atan2(worldMouseY - me.y, worldMouseX - me.x);

    if (
        now - this.lastAimSentAt >= AIM_SEND_INTERVAL_MS &&
        Math.abs(angle - this.lastAimAngle) > 0.01
    ) {
        this.lastAimAngle = angle;
        this.lastAimSentAt = now;
        this.socket.send({ type: 'AIM', angle });
    }
    }

    private render(): void {
    const { ctx, canvas } = this;
    ctx.fillStyle = '#0f1117';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const { camX, camY } = this.getCameraOffset();

    ctx.save();
    ctx.translate(-Math.round(camX), -Math.round(camY));

    // 1. Floor grid
    ctx.strokeStyle = '#1d2230';
    ctx.lineWidth = 1;
    const worldW = GRID_WIDTH * TILE_SIZE;
    const worldH = GRID_HEIGHT * TILE_SIZE;

    for (let x = 0; x <= worldW; x += TILE_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, worldH);
        ctx.stroke();
    }
    for (let y = 0; y <= worldH; y += TILE_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(worldW, y);
        ctx.stroke();
    }

    // 2. Rock & ore tiles from authoritative server grid
    for (const tile of this.grid.getTiles()) {
        if (tile.type === TILE_TYPE.EMPTY) continue;
        ctx.fillStyle = tile.type === TILE_TYPE.ORE ? '#d4a72c' : '#3a4256';
        ctx.fillRect(tile.gx * TILE_SIZE, tile.gy * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }

    // 3. All players (local = blue, remote = green)
    for (const player of this.players) {
        const isMe = player.id === this.myPlayerId;
        ctx.fillStyle = isMe ? '#4ea8de' : '#3fb950';
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        const barrelLen = PLAYER_RADIUS + 10;
        ctx.strokeStyle = '#e6edf3';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(
        player.x + Math.cos(player.aimAngle) * barrelLen,
        player.y + Math.sin(player.aimAngle) * barrelLen
        );
        ctx.stroke();

        ctx.fillStyle = '#e6edf3';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(player.name, player.x, player.y - PLAYER_RADIUS - 8);
    }

    ctx.restore();

    // 4. Crosshair reticle
    const mx = this.input.mouseX;
    const my = this.input.mouseY;
    ctx.strokeStyle = 'rgba(230, 237, 243, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(mx, my, 7, 0, Math.PI * 2);
    ctx.stroke();
    }
}
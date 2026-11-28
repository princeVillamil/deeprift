import { GRID_HEIGHT, GRID_WIDTH, TILE_SIZE, TILE_TYPE, PLAYER_RADIUS, PLAYER_SPEED } from "@deeprift/shared";
import { CaveGrid } from "./CaveGrid";
import { InputManager } from "./InputManager";
import { moveCircleWithGridCollision } from "./Collision";

const MINE_RANGE = TILE_SIZE * 1.75
const MINE_DAMAGE = 10
const MINE_COOLDOWN_SEC = 0.25

export class GameEngine {
    private ctx: CanvasRenderingContext2D;
    private rafId: number | null = null
    private lastTime = 0

    private grid = new CaveGrid();

    private mineCooldown = 0


    private input: InputManager
    private player = {
        x: (Math.floor(GRID_WIDTH / 2) + 0.5) * TILE_SIZE,
        y: (Math.floor(GRID_HEIGHT / 2) + 0.5) * TILE_SIZE,
        aimAngle: 0,
    }
    
    private getCameraOffset(): { camX: number; camY: number }{
        return {
            camX: this.player.x - this.canvas.width / 2,
            camY: this.player.y - this.canvas.height / 2
        }
    }

    private findTargetedTile(): { gx: number; gy: number } | null {
        const cos = Math.cos(this.player.aimAngle)
        const sin = Math.sin(this.player.aimAngle)

        for ( let dist = PLAYER_RADIUS; dist <= MINE_RANGE; dist += 8 ){
            const wx = this.player.x + cos * dist;
            const wy = this.player.y + sin * dist;
            const {gx, gy} = CaveGrid.worldToGrid(wx, wy)

            if (this.grid.isSolid(gx, gy)){
                return this.grid.isBorder(gx, gy) ? null : {gx, gy}
            }
        }
        return null

    }   

    constructor(private canvas: HTMLCanvasElement){


        const ctx = canvas.getContext('2d')
        this.input = new InputManager(canvas)
        if (!ctx){
            throw new Error('Could not acquire 2D canvas context');
        }
        this.ctx = ctx
    }

    start(): void{
        if (this.rafId !== null) return;
        this.lastTime = performance.now();
        this.rafId = requestAnimationFrame(this.loop);

    }

    destroy(): void{
        if (this.rafId !== null){
            cancelAnimationFrame(this.rafId)
            this.rafId = null;
        }
        this.input.destroy()
    }

    private loop = (now: number): void =>{
        const dt = Math.min((now - this.lastTime) / 1000, 0.05);
        this.lastTime = now

        this.update(dt);
        this.render();

        this.rafId = requestAnimationFrame(this.loop)
    }

    private update(dt: number): void{
        const { dx, dy } = this.input.getMoveVector();

        const { camX, camY } = this.getCameraOffset();
        const worldMouseX = this.input.mouseX + camX;
        const worldMouseY = this.input.mouseY + camY;
        this.player.aimAngle = Math.atan2(
            worldMouseY - this.player.y,
            worldMouseX - this.player.x,
            
        )
        this.mineCooldown = Math.max(0, this.mineCooldown - dt)
        const wantsMine = this.input.mouseDown || this.input.isKeyDown('KeyE');

        if (wantsMine && this.mineCooldown <= 0){
            const target = this.findTargetedTile();
            if (target){
                this.grid.damageTile(target.gx, target.gy, MINE_DAMAGE)
                this.mineCooldown = MINE_COOLDOWN_SEC
            }
        }

        if (dx !== 0 || dy !== 0) {
        const moved = moveCircleWithGridCollision(
            this.player.x,
            this.player.y,
            dx * PLAYER_SPEED * dt,
            dy * PLAYER_SPEED * dt,
            PLAYER_RADIUS,
            this.grid
        );
        this.player.x = moved.x;
        this.player.y = moved.y;
        }
    }

    private render(): void {
        const { ctx, canvas } = this;
        ctx.fillStyle = '#0f1117';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const { camX, camY } = this.getCameraOffset();

        ctx.save();
        ctx.translate(-Math.round(camX), -Math.round(camY));

        // 1. Faint cavern floor grid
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

        // 2. Rock & ore tiles + damage shading
        for (const tile of this.grid.getTiles()) {
        if (tile.type === TILE_TYPE.EMPTY) continue;

        const px = tile.gx * TILE_SIZE;
        const py = tile.gy * TILE_SIZE;

        ctx.fillStyle = tile.type === TILE_TYPE.ORE ? '#d4a72c' : '#3a4256';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

        if (tile.hp < tile.maxHp && tile.maxHp > 0) {
            const damageRatio = 1 - tile.hp / tile.maxHp;
            ctx.fillStyle = `rgba(15, 17, 23, ${0.55 * damageRatio})`;
            ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
        }

        // 3. Highlight the currently aimed solid tile in mining range
        const target = this.findTargetedTile();
        if (target) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(
            target.gx * TILE_SIZE + 1,
            target.gy * TILE_SIZE + 1,
            TILE_SIZE - 2,
            TILE_SIZE - 2
        );
        }

        // 4. Player body + directional aim barrel
        ctx.fillStyle = '#4ea8de';
        ctx.beginPath();
        ctx.arc(this.player.x, this.player.y, PLAYER_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        const barrelLen = PLAYER_RADIUS + 10;
        ctx.strokeStyle = '#e6edf3';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(this.player.x, this.player.y);
        ctx.lineTo(
        this.player.x + Math.cos(this.player.aimAngle) * barrelLen,
        this.player.y + Math.sin(this.player.aimAngle) * barrelLen
        );
        ctx.stroke();

        ctx.restore();

        // 5. Screen-space crosshair reticle at the cursor
        const mx = this.input.mouseX;
        const my = this.input.mouseY;
        ctx.strokeStyle = 'rgba(230, 237, 243, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mx, my, 7, 0, Math.PI * 2);
        ctx.stroke();
    }


}
import { TICK_MS, type ServerSnapshot } from "@deeprift/shared";
import type { World } from "./World.js";

const MAX_ELAPSED_MS = TICK_MS * 5 // Cap catch-up to 5 ticks (250ms)

export class GameLoop{
    private timer: NodeJS.Timeout | null = null;
    private running = false;
    private lastTime = 0
    private accumulator = 0

    constructor(
        private world: World,
        private onSnapshot: (snapshot: ServerSnapshot) => void
    ) {}

    start(): void{
        if (this.running) return;
        this.running = true
        this.lastTime = performance.now()
        this.accumulator = 0
        this.scheduleNext(TICK_MS);
    }
    stop(): void {
        this.running = false;
        if (this.timer){
            clearTimeout(this.timer)
            this.timer = null
        }
    }

    private scheduleNext(delayMs: number): void{
        if (!this.running) return;
        this.timer = setTimeout(this.step, Math.max(1, Math.floor(delayMs)))
    }
    private step = (): void => {
        if (!this.running) return;
        const now = performance.now()
        const elapsed = Math.min(now - this.lastTime, MAX_ELAPSED_MS)
        this.lastTime = now
        this.accumulator += elapsed

        let stepped = false;
        const fixedDtSeconds = TICK_MS / 1000
        while ( this.accumulator >= TICK_MS ){
            this.world.tick(fixedDtSeconds)
            this.accumulator -= TICK_MS
            stepped = true
        }

        if (stepped){
            this.onSnapshot(this.world.getSnapshot())
        }

        this.scheduleNext(TICK_MS - this.accumulator)
    }
}

export interface MoveVector{
    dx: number;
    dy: number;
}

export class InputManager {
    private keys = new Set<string>();
    mouseX = 0;
    mouseY = 0;
    mouseDown = false

    constructor(private canvas: HTMLCanvasElement){
        window.addEventListener('keydown', this.onKeyDown);
        window.addEventListener('keyup', this.onKeyUp);
        window.addEventListener('blur', this.onBlur);
        canvas.addEventListener('mousemove', this.onMouseMove);
        canvas.addEventListener('mousedown', this.onMouseDown);
        window.addEventListener('mouseup', this.onMouseUp);   
    }

    destroy(): void{
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('keyup', this.onKeyUp);
        window.removeEventListener('blur', this.onBlur);
        this.canvas.removeEventListener('mousemove', this.onMouseMove);
        this.canvas.removeEventListener('mousedown', this.onMouseDown);
        window.removeEventListener('mouseup', this.onMouseUp);
        this.keys.clear();
    }

    isKeyDown(code: string): boolean{
        return this.keys.has(code);
    }

    getMoveVector(): MoveVector{
        let dx = 0
        let dy = 0

        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;

        const len = Math.hypot(dx, dy);
        if (len > 0){
            dx /= len;
            dy /= len;
        }
        return {dx, dy}
    }

    private onKeyDown = (e: KeyboardEvent): void =>{
        this.keys.add(e.code)
    }
    private onKeyUp = (e: KeyboardEvent): void => {
        this.keys.delete(e.code);   
    };

    private onBlur = (): void => {
        this.keys.clear();
        this.mouseDown = false;
    };

    private onMouseMove = (e: MouseEvent): void => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouseX = e.clientX - rect.left;
        this.mouseY = e.clientY - rect.top;
    };

    private onMouseDown = (e: MouseEvent): void => {
        if (e.button === 0) this.mouseDown = true;
    };

    private onMouseUp = (e: MouseEvent): void => {
        if (e.button === 0) this.mouseDown = false;
    };

}
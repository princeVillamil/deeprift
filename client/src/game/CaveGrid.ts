import { GRID_HEIGHT, GRID_WIDTH, TILE_SIZE, TILE_TYPE, type Tile, type TileType } from "@deeprift/shared";

const TILE_MAX_HP: Record<TileType, number> = {
    [TILE_TYPE.EMPTY]: 0,
    [TILE_TYPE.ROCK]: 30,
    [TILE_TYPE.ORE]: 50,
}

export interface TileDamageResults{
    tile: Tile;
    previousType: TileType;
    destroyed: boolean;
}

export class CaveGrid{
    readonly width: number;
    readonly height: number;
    private tiles: Tile[] = []

    constructor(width = GRID_WIDTH, height = GRID_HEIGHT){
        this.width = width
        this.height = height
        this.generate()
    }

    generate(): void{
        const cx = Math.floor(this.width / 2);
        const cy = Math.floor(this.height / 2);
        this.tiles = [];

        for(let gy = 0; gy < this.height; gy++){
            for (let gx = 0; gx < this.width; gx++){
                const type = this.pickInitialTileType(gx, gy, cx, cy)
                const maxHp = TILE_MAX_HP[type];
                this.tiles.push({gx,gy, type, hp: maxHp, maxHp})
                
            }
        }
    }

    private pickInitialTileType(
        gx: number,
        gy: number,
        cx: number,
        cy: number
    ): TileType{
        if (this.isBorder(gx, gy)) return TILE_TYPE.ROCK;
        if (Math.abs(gx - cx) <= 3 && Math.abs(gy - cy) <= 3) return TILE_TYPE.EMPTY;

        const roll = Math.random();
        if (roll < 0.08) return TILE_TYPE.ORE;
        if (roll < 0.35) return TILE_TYPE.ROCK;
        return TILE_TYPE.EMPTY
    }

    inBounds(gx: number, gy: number): boolean{
        return gx >= 0 && gy >= 0 && gx < this.width && gy < this.height;
    }

    isBorder(gx: number, gy: number): boolean{
        return gx === 0 || gy === 0 || gx === this.width - 1 || gy === this.height - 1;
    }

    getTile(gx: number, gy: number): Tile | undefined{
        if (!this.inBounds(gx, gy)) return undefined
        return this.tiles[gy * this.width + gx]
    }

    isSolid(gx: number, gy: number): boolean{
        const tile = this.getTile(gx, gy);
        if (!tile) return true;
        return tile.type !== TILE_TYPE.EMPTY
    }

    damageTile(gx: number, gy: number, amount: number): TileDamageResults | null{
        if (amount <= 0 || this.isBorder(gx, gy)) return null;
        const tile = this.getTile(gx, gy);
        if (!tile || tile.type === TILE_TYPE.EMPTY) return null;

        const previousType = tile.type;
        tile.hp = Math.max(0, tile.hp - amount);
        const destroyed = tile.hp === 0
        if (destroyed) {
            tile.type = TILE_TYPE.EMPTY
            tile.maxHp = 0
        }

        return { tile, previousType, destroyed };
    }

    getTiles(): readonly Tile[]{
        return this.tiles;
    }

    loadTiles(tiles: Tile[], width = this.width, height = this.height): void {
        this.tiles = tiles.map((t)=> ({...t}))
        // Keep width/height readonly or make them non-readonly if needed;
        // for now gridWidth/gridHeight match GRID_WIDTH/GRID_HEIGHT from @deeprift/shared.
        void width;
        void height;
    }

    static worldToGrid(wx: number, wy: number): { gx: number; gy: number }{
        return {
            gx: Math.floor(wx / TILE_SIZE),
            gy: Math.floor(wy / TILE_SIZE)
        }
    }
}
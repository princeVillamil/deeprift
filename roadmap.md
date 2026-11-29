# DeepRift — 7-Day Step-by-Step Build Roadmap

This roadmap turns the architecture in [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) into concrete, day-by-day engineering steps, with the **thought process** behind each design decision and a **verification checkpoint** at the end of every day.

---

## Day 1 — Monorepo Scaffold, Cave Grid, Local WASD & Mouse Aiming

### Part A: Monorepo & Hello-World Init *(Completed)*

#### Step 1: Root Monorepo Setup `[x]`
1. Run `npm init -y` in the root (`deeprift/`).
2. Set `"private": true` and `"workspaces": ["shared", "client", "server"]` in `package.json`.
3. Create `tsconfig.base.json` with `"strict": true`, `"skipLibCheck": true`, `"esModuleInterop": true`, `"forceConsistentCasingInFileNames": true`, and `"isolatedModules": true`.

> **Thought process:** Workspaces let `client` and `server` import `@deeprift/shared` via Node module resolution instead of fragile `../../shared/...` paths. Inheriting `tsconfig.base.json` keeps strictness identical across packages while letting `client` add DOM/JSX and `server` target Node.

#### Step 2: Initialize `shared/` First `[x]`
1. Create `shared/package.json` (`"name": "@deeprift/shared"`, `"exports": { ".": "./src/index.ts" }`) and `shared/tsconfig.json`.
2. Create `shared/src/constants.ts` (`TICK_RATE_HZ`, `TICK_MS`, `TILE_SIZE`, `GRID_WIDTH`, `GRID_HEIGHT`, `PLAYER_*`, `TILE_TYPE`).
3. Create `shared/src/protocol.ts` (`Vec2`, `Tile`, `Player`, `Bullet`, `Monster`, `ClientMessage`, `ServerSnapshot`, `ServerMessage`). *(Use `./constants.js` on the relative import for `NodeNext` compatibility.)*
4. Re-export everything from `shared/src/index.ts` and run `npm install` at the root.

#### Step 3: Initialize `server/` (Node + Fastify + `ws`) `[x]`
1. Configure `server/package.json` (`fastify`, `ws`, `@deeprift/shared`, `typescript`, `tsx`, `@types/node`, `@types/ws`) and `server/tsconfig.json` (`"moduleResolution": "NodeNext"`).
2. Create `server/src/index.ts` with Fastify on `0.0.0.0:PORT`, `GET /health`, `new WebSocketServer({ server: app.server })`, a `20Hz` heartbeat interval, and `SIGINT`/`SIGTERM` shutdown.

> **Thought process:** Attaching `ws` to Fastify's `http.Server` keeps HTTP and WebSockets on a **single port** (required by Render/Fly.io), and `0.0.0.0` ensures Docker containers accept external connections.

#### Step 4: Initialize `client/` (Vite + React + TypeScript) `[x]`
1. Configure `client/package.json` (`react`, `react-dom`, `@deeprift/shared`, `@vitejs/plugin-react`, `vite`, `typescript`), `client/tsconfig.json` (`"types": ["vite/client"]`), `client/vite.config.ts`, and `client/index.html`.
2. Split `client/src/` cleanly:
   * `src/game/GameEngine.ts` — pure TS `60fps` Canvas loop (zero React imports, `destroy()` cancels `requestAnimationFrame` for StrictMode safety).
   * `src/net/SocketClient.ts` — `WebSocket` wrapper stub.
   * `src/ui/Hud.tsx` — React overlay with `pointerEvents: 'none'` so it never steals canvas mouse aiming.
   * `src/App.tsx` — mounts `<canvas>` once and passes the element to `GameEngine`.

#### Step 5: Init Wiring Checkpoint `[x]`
1. `npm run typecheck -w server` and `npm run typecheck -w client` pass with 0 errors.
2. Server starts and responds on `GET /health`.
3. Client renders the fullscreen dark grid using `TILE_SIZE`, `GRID_WIDTH`, and `GRID_HEIGHT` from `@deeprift/shared`.

---

### Part B: Local Cave Sandbox *(Completed)*

#### Step 6: Destructible Cave Grid `[x]`
1. Create `client/src/game/CaveGrid.ts` (keep it pure TypeScript—no Canvas calls inside the data structure).
2. Store a `GRID_WIDTH x GRID_HEIGHT` array of `Tile` objects (`EMPTY`, `ROCK`, `ORE` using `TILE_TYPE` from `@deeprift/shared`), with border walls, a cleared spawn room in the center, and random rock/ore clusters.
3. Add helper methods: `getTile(gx, gy)`, `isSolid(gx, gy)`, and `damageTile(gx, gy, amount)` (turns a tile into `EMPTY` when `hp <= 0`).

> **Thought process:** Keeping grid data and collision math free of `CanvasRenderingContext2D` means you can mirror or move the exact same logic into `server/src/sim/` on Day 2.

#### Step 7: Local WASD Movement & Wall Collision `[x]`
1. Create `client/src/game/InputManager.ts` to track pressed keys (`KeyW`, `KeyA`, `KeyS`, `KeyD` / arrows) and mouse position relative to the `<canvas>`.
2. In `GameEngine.update(dt)`, compute a movement vector `(dx, dy)` and **normalize** diagonal movement (`dx *= 1 / Math.SQRT2`, `dy *= 1 / Math.SQRT2`) so moving diagonally isn't 1.41x faster.
3. Resolve **circle-vs-tile-AABB collision** one axis at a time (move X → resolve overlaps with nearby solid tiles; move Y → resolve overlaps) using `PLAYER_RADIUS` and `PLAYER_SPEED`.

> **Thought process:** Resolving X and Y independently lets the player **slide smoothly along cave walls** when pressing diagonal keys instead of snagging on tile corners.

#### Step 8: Mouse Aiming, Camera & Local Destruction Test `[x]`
1. Add a simple camera offset centering the canvas viewport on the player `(camX = player.x - canvas.width / 2, camY = player.y - canvas.height / 2)`.
2. Convert mouse screen `(mx, my)` to world `(mx + camX, my + camY)` and compute `aimAngle = Math.atan2(worldY - player.y, worldX - player.x)`.
3. Render solid rock/ore tiles (with distinct colors), the player circle + aim barrel/reticle, and wire a temporary local left-click or `E` key action that calls `caveGrid.damageTile(...)` on the aimed adjacent tile.

### Day 1 Checkpoint
- [x] You can walk around a generated rock/ore cave with WASD at consistent speed in all 8 directions.
- [x] You collide and slide cleanly against rock/ore walls without clipping through corners.
- [x] Aiming rotates smoothly 360° toward the cursor, and breaking an adjacent tile turns it into walkable space—with zero React re-renders during gameplay.

---

## Day 2 — Authoritative `ws` Server, `20Hz` Tick Loop & Multi-Client Sync

### Step 1: Finalize Day 2 Protocol in `shared/`
1. Review `ClientMessage` (`JOIN`, `MOVE`, `AIM`) and `ServerMessage` (`WELCOME`, `SNAPSHOT`) in `shared/src/protocol.ts`.
2. Ensure `shared/src/protocol.ts` uses `./constants.js` so `NodeNext` builds cleanly.

### Step 2: Build Decoupled Server Simulation (`server/src/sim/`)
1. Create `server/src/sim/World.ts` (zero `fastify` or `ws` imports).
2. Move cave generation + circle-vs-tile-AABB collision into `World` (or `server/src/sim/CollisionSystem.ts`).
3. Store:
   * `tiles: Tile[]`
   * `players: Map<string, Player>`
   * `inputQueue: QueuedInput[]` (or latest `MOVE`/`AIM` intent per player per tick)
4. Implement `World.addPlayer(id, name)`, `World.removePlayer(id)`, `World.queueInput(id, msg)`, and `World.tick(dtSeconds)`:
   * Drain queued inputs deterministically in arrival order.
   * Clamp normalized movement vectors (`Math.hypot(dx, dy) > 1`) so hacked clients can't speed-hack.
   * Advance positions and resolve wall collisions.

> **Thought process:** Queuing client intents and processing them inside a single-threaded `tick()` function eliminates race conditions between concurrent WebSocket messages.

### Step 3: Drift-Compensated `20Hz` Loop
1. Replace the placeholder `setInterval` in `server/src/index.ts` with a fixed-timestep loop (`server/src/sim/GameLoop.ts`):
   * Track `lastTime = performance.now()` and accumulate `elapsed`, stepping `world.tick(TICK_MS / 1000)` once per `50ms` slice.
   * After stepping, call `onSnapshot(world.getSnapshot())`.

### Step 4: WebSocket Connection Manager (`server/src/net/WsManager.ts`)
1. On `connection`: assign a `playerId` (`crypto.randomUUID()`), parse incoming JSON inside `try/catch`, and validate message shape before passing to `world`.
2. On `JOIN`: add player to `world` and send `WELCOME` (their `playerId` + full `tiles` array) **only to that socket**.
3. On `MOVE` / `AIM`: enqueue into `world`.
4. On `close`: remove player from `world`.
5. On every tick snapshot: serialize `ServerSnapshot` once (`JSON.stringify`) and broadcast to all `OPEN` joined clients.

> **Thought process:** Sending the full grid once on `WELCOME` and broadcasting only entity snapshots at `20Hz` keeps per-tick JSON payloads tiny.

### Step 5: Connect `client/` to the Server
1. Implement `SocketClient.connect(url)` in `client/src/net/SocketClient.ts` with typed `onMessage(handler: (msg: ServerMessage) => void)` and `onStatusChange`.
2. In `GameEngine`:
   * Send `JOIN` on open.
   * Send `MOVE` / `AIM` intents when input changes (or at `20Hz` tick cadence—avoid spamming 100+ WS messages/sec on mousemove!).
   * Render all `players` from the latest `ServerSnapshot`, highlighting the local player (`player.id === myPlayerId`).

### Day 2 Checkpoint
- [ ] Run server and client (`npm run dev -w server`, `npm run dev -w client`).
- [ ] Open **two browser tabs** to `http://localhost:5173`.
- [ ] Moving/aiming in Tab 1 updates Tab 2 in real time, and closing Tab 1 immediately removes that player from Tab 2.

---

## Day 3 — Server-Side Projectiles, Cooldowns, Tile HP & Resource Collection

### Step 1: Extend Shared Constants & Protocol
1. In `shared/src/constants.ts`, add combat/mining constants: `BULLET_SPEED`, `BULLET_RADIUS`, `BULLET_TTL_MS`, `FIRE_COOLDOWN_MS`, `MINE_COOLDOWN_MS`, `MINE_RANGE`, `MINE_DAMAGE`, `ORE_GOLD_VALUE`.
2. Add `gold: number` (or `sharedGold: number` on `ServerSnapshot`) and `lastShotAt` (server-only) / `TILE_UPDATE` handling.

### Step 2: Authoritative Shooting & Swept Bullet Collision
1. On `SHOOT` intent in `World.tick()`:
   * Check `now - player.lastShotTick >= FIRE_COOLDOWN_MS` (server decides fire rate—ignore spam).
   * Spawn a `Bullet` at the player's muzzle with `(vx, vy) = (Math.cos(aimAngle) * BULLET_SPEED, Math.sin(aimAngle) * BULLET_SPEED)`.
2. During each tick, advance every bullet from `prevPos` to `nextPos` using **swept segment checks** (or 3–4 sub-steps per `50ms` tick):
   * If the bullet hits a solid `ROCK` or `ORE` tile, damage the tile (optional) or despawn the bullet and emit a `TILE_UPDATE` if HP changed.

> **Thought process:** At `20Hz` (`50ms`), a `700 px/s` bullet moves `35 px` per tick—wider than a `32 px` tile! Without sub-stepping or raycasting `prevPos -> nextPos`, bullets tunnel right through thin walls.

### Step 3: Authoritative Mining & Deterministic Resource Award
1. On `MINE` intent in `World.tick()`:
   * Validate mining cooldown and distance (`<= MINE_RANGE`) to the target tile along `player.aimAngle`.
   * Apply damage sequentially in the tick loop.
   * Only the exact hit that drops `tile.hp` from `> 0` to `<= 0` flips `tile.type = TILE_TYPE.EMPTY`, awards `ORE_GOLD_VALUE`, and pushes a `TILE_UPDATE` delta.

> **Thought process:** Sequential per-tick resolution guarantees that if two players mine the same ore node in the same `50ms` window, only one killing blow triggers the gold payout.

### Step 4: Client Bullet & Tile Damage Rendering
1. Handle `TILE_UPDATE` in `GameEngine` to mutate the local client tile array without re-receiving the whole map.
2. Render `snapshot.bullets` as glowing projectiles and draw subtle damage shading/cracks on tiles where `tile.hp < tile.maxHp`.
3. Wire mouse-down (`SHOOT`) and right-click / `Space` / `E` (`MINE`) inputs in `InputManager`.

### Day 3 Checkpoint
- [ ] Left-click fires server-validated bullets at a capped fire rate; bullets collide with rock/ore walls and disappear.
- [ ] Mining ore breaks the tile across all connected tabs simultaneously and increments gold exactly once per ore node.

---

## Day 4 — Monster Spawning, AI FSM, Combat & Respawn/Extraction

### Step 1: Monster Constants & Spawner
1. Add monster tuning constants in `shared/src/constants.ts` (`MONSTER_RADIUS`, `MONSTER_SPEED`, `MONSTER_MAX_HP`, `MONSTER_AGGRO_RANGE`, `MONSTER_ATTACK_RANGE`, `MONSTER_DAMAGE`, `MONSTER_ATTACK_COOLDOWN_MS`, `MAX_MONSTERS`).
2. Add a wave/periodic spawner in `World.tick()` that picks random `EMPTY` tiles far enough away from active players.

### Step 2: Finite-State-Machine AI (`server/src/sim/EnemyAI.ts`)
Implement a pure per-tick FSM for each monster:
* **`IDLE`:** Scan for nearest alive player within `MONSTER_AGGRO_RANGE`. If found → transition to `CHASE`.
* **`CHASE`:** Move toward target player using the same circle-vs-tile-AABB wall-sliding collision. If target dies/leaves range → `IDLE`. If distance `<= MONSTER_ATTACK_RANGE` → `ATTACK`. *(Optional: if blocked by a destructible rock tile for >1s, let the monster bash/damage the tile!)*
* **`ATTACK`:** Deal `MONSTER_DAMAGE` to target player when attack cooldown is ready; if player moves out of range → `CHASE`.

> **Thought process:** Keeping EnemyAI a deterministic FSM (`IDLE` → `CHASE` → `ATTACK`) makes monster behavior easy to debug, serialize in `ServerSnapshot`, and display visually on the client.

### Step 3: Combat Damage, Player Death & Respawn / Extraction
1. Add swept segment-vs-circle checks for bullets hitting monsters: decrement `monster.hp`, remove monster when `hp <= 0`, and optionally drop bonus gold.
2. When `player.hp <= 0`: mark player dead/respawning for `N` seconds, then respawn them in the safe center cavern with full HP (or add an extraction pad tile that banks gold and resets the cavern when cleared).

### Step 4: Render Monsters & Combat State
1. Render each `Monster` in `GameEngine` colored/styled by `monster.state` (`IDLE`, `CHASE`, `ATTACK`) plus a mini HP bar above damaged monsters.
2. Render player HP bars (or show local HP in the HUD).

### Day 4 Checkpoint
- [ ] Monsters spawn away from players, transition from `IDLE` → `CHASE` → `ATTACK` as you approach, damage you on contact, and die cleanly when shot.
- [ ] Player death triggers a clean respawn (or extraction) without crashing the server loop or disconnecting the socket.

---

## Day 5 — React HUD Overlay, Upgrade Shop & Cold-Path Persistence

### Step 1: Low-Frequency State Bridge (`GameEngine` → React)
1. Define a `HudState` interface (`hp`, `maxHp`, `gold`, `upgradeLevel`, `connected`, `playerCount`, `dead`).
2. Pass an `onHudChange(state: HudState)` callback into `GameEngine` and invoke it **only when a HUD value actually changes**—preserving `0` unnecessary React renders during `60fps` movement.

### Step 2: React UI (`client/src/ui/`)
1. **Join Modal (`JoinModal.tsx`):** Lets the player enter a callsign before sending `JOIN`.
2. **HUD Overlay (`Hud.tsx`):** Displays HP bar, shared/personal gold, active players count, and connection status.
3. **Upgrade Shop (`ShopPanel.tsx`):** Toggleable panel (e.g., `Tab` or button) to spend gold on `Fire Rate`, `Bullet Damage`, or `Mining Power`. Sends an `UPGRADE` `ClientMessage`; the server validates gold balance and updates the player's stats authoritatively.

### Step 3: Cold-Path Persistence (`server/src/db/`)
1. Define a small `StatsStore` interface (`recordRun`, `getTopPlayers`) in `server/src/db/StatsStore.ts`.
2. Implement an **SQLite** (or PostgreSQL) adapter plus an in-memory fallback so local dev and single-container Docker work even without external DB setup.
3. Call `statsStore.recordRun(...)` asynchronously **only on join, extraction, or disconnect**—never inside `World.tick()`.
4. Add `GET /leaderboard` on Fastify to serve top miners/slayers to the client UI.

> **Thought process:** Keeping SQL I/O strictly on the cold path ensures a slow DB query can never stall the `50ms` simulation tick.

### Day 5 Checkpoint
- [ ] You can enter a name, mine gold, buy a server-validated upgrade in the React shop, and see your stats appear in `GET /leaderboard` after disconnecting/extracting.

---

## Day 6 — Client Interpolation, Disconnect Handling & Visual Polish

### Step 1: Snapshot Interpolation (`client/src/game/Interpolator.ts`)
1. Buffer the last 2–3 `ServerSnapshot`s with their arrival/server timestamps.
2. Render remote players, monsters, and bullets at `renderTime = now - 100ms` (2 ticks behind) by linearly interpolating (`lerp`) positions and angles between the surrounding two snapshots.

> **Thought process:** The server ticks every `50ms` (`20Hz`), while the browser paints every `16.6ms` (`60fps`). Without interpolation, entities teleport in choppy `50ms` steps. Interpolation trades `~100ms` of visual buffer on remote entities for buttery `60fps` motion. *(Document this trade-off vs. client-side prediction in your `README.md`!)*

### Step 2: Heartbeat & Reconnect Handling
1. On the server (`WsManager.ts`), implement WebSocket `ping`/`pong` heartbeats every `10–15s` and terminate unresponsive sockets so half-open TCP drops don't leave ghost players in the cavern.
2. On the client (`SocketClient.ts` + `Hud.tsx`), show a clear "Disconnected / Reconnecting" banner if the socket drops, and allow clean rejoin without refreshing the page.

### Step 3: Canvas Visual Feedback ("Game Feel")
Add lightweight, Canvas-only polish inside `GameEngine` (zero React overhead):
* White **hit flashes** (50–80ms) on damaged monsters and tiles.
* **Ore/rock chip particles** when mining or breaking a tile.
* **Muzzle flash** and brief **screen shake** (damped camera offset) on shooting/taking damage.
* Floating `+10g` or damage numbers.

### Day 6 Checkpoint
- [ ] Remote players and monsters glide smoothly at `60fps` even though the server updates at `20Hz`.
- [ ] Killing a client's network/tab removes the player cleanly via heartbeat/close, and mining/combat feels responsive and readable.

---

## Day 7 — Dockerization, Live Deployment & Portfolio README

### Step 1: Production Build Pipeline
1. Decide how `server/` consumes `shared/` in production:
   * Either add a `"build": "tsc"` step to `shared/` (emitting `shared/dist/`) and switch `server/build` to compile cleanly to `dist/`, **or** run the production server with `tsx` inside the container.
2. Configure Fastify (using `@fastify/static`) to serve `client/dist/` in production so **one container** serves both the React app and the WebSocket endpoint on a single `PORT`.

### Step 2: Dockerize the Application
1. Add `.dockerignore` (`node_modules`, `**/dist`, `.git`).
2. Create a multi-stage `Dockerfile`:
   * **Stage 1 (`builder`):** Copy `package*.json`, `shared/`, `client/`, `server/`, install deps (`npm ci`), and build `client` (and `shared`/`server`).
   * **Stage 2 (`runner`):** Minimal `node:22-alpine` image copying production dependencies + built artifacts, exposing `PORT`, and starting Fastify + `ws`.
3. Test locally with `docker build -t deeprift .` and `docker run -p 3001:3001 deeprift`.

### Step 3: Deploy Live Demo
1. Deploy the Docker image to **Render** or **Fly.io**.
2. Verify `https://<your-app>/health` returns `200 OK` and the client connects over `wss://` (auto-detected from `window.location.protocol === 'https:' ? 'wss:' : 'ws:'`).

### Step 4: Finalize `README.md`
Include everything a technical reviewer or recruiter looks for:
* Live playable demo link + gameplay GIF/screenshot.
* Architecture diagram (Hot Path `20Hz` simulation + `ws` snapshots vs. Cold Path async DB + `60fps` Canvas loop).
* Explicit engineering trade-offs section (single-port Fastify+`ws`, swept bullet collision at `20Hz`, tile delta events vs full-grid snapshots, snapshot interpolation vs prediction).
* Local setup & Docker run instructions.

### Day 7 Checkpoint
- [ ] `docker build` & `docker run` serve the complete multiplayer game locally.
- [ ] Two people on different networks can open the live deployed URL and play together.

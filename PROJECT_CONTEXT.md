# DeepRift — Project Context & Architecture Blueprint

## 1. Project Overview
**DeepRift** is a 2D top-down multiplayer co-op mining and shooter micro-sandbox built over a 7-day sprint. Players drop into a shared subterranean cavern, shoot hostile monsters, mine destructible rock and ore nodes, and collect shared resources.

### Primary Goals
* **Portfolio & Resume Focus:** Built to demonstrate core software engineering fundamentals for full-stack, backend, and general software developer roles—specifically real-time state synchronization, authoritative server validation, race-condition handling, and clean client-server separation.
* **Strict 7-Day Scope:** Prioritize deterministic simulation, low-latency networking, clean TypeScript architecture, and production deployment over complex art assets, multiple maps, or narrative features.

---

## 2. Tech Stack & Engineering Rationale

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Language** | **TypeScript** (Monorepo) | Shared types and protocol contracts (`Player`, `Tile`, `Bullet`, `Monster`, `ClientMessage`, `ServerSnapshot`) across client and server eliminate serialization drift. |
| **Frontend** | **React + HTML5 Canvas** (Vite) | React manages outer UI/HUD overlays (join screen, HP/gold counters, upgrade shop), while a decoupled vanilla TypeScript module runs the `60fps` Canvas render loop without triggering React re-renders. |
| **Backend** | **Node.js + Fastify** | Non-blocking event loop for concurrent WebSocket connections alongside lightweight HTTP endpoints (health checks, stats/leaderboards). |
| **Real-Time Sync** | **`ws` (Native WebSockets)** | Custom lightweight JSON protocol over raw WebSockets (`20Hz` server tick rate) instead of heavy abstractions, demonstrating explicit handling of heartbeats, disconnects, and state snapshots. |
| **Persistence** | **PostgreSQL** (or SQLite) | Cold-path async storage for persistent player stats, total mined gold, or high scores—kept strictly off the `50ms` hot simulation loop. |
| **Deployment** | **Docker + Render / Fly.io** | Containerized deployment with clean environment configuration and a live playable demo link. |

---

## 3. Core Architectural Principles

1. **Authoritative Server (Single Source of Truth):**
   * Clients never report damage dealt, ore mined, or authoritative positions.
   * Clients stream **inputs/intents** (`MOVE`, `AIM`, `SHOOT`, `MINE`), and the server validates cooldowns, line-of-sight/range, collisions, and entity health before broadcasting state updates.
2. **Decoupled Simulation & Rendering:**
   * Core game logic (`World`, `CollisionSystem`, `EnemyAI`) has zero dependencies on React or HTML5 Canvas APIs so it remains modular, testable, and portable.
3. **Hot Path vs. Cold Path Separation:**
   * **Hot Path (`20Hz` / `50ms` tick):** In-memory state mutations, projectile physics, AI state machines, and WebSocket snapshot broadcasts.
   * **Cold Path (Async I/O):** Database reads/writes triggered only on player join, extraction, or disconnect.
4. **Deterministic Tick Processing:**
   * Incoming player actions are queued and resolved sequentially per server tick to avoid race conditions (e.g., two players mining the same ore node or landing the killing blow on a monster simultaneously).

---

## 4. Repository Structure

```text
DeepRift/
├── client/                 # Vite + React + HTML5 Canvas client
│   ├── src/
│   │   ├── game/           # 60fps Canvas renderer, input capture, client interpolation
│   │   ├── net/            # Native WebSocket client wrapper
│   │   ├── ui/             # React HUD, join modal, upgrade shop
│   │   └── App.tsx
│   └── package.json
├── server/                 # Node.js + Fastify + ws authoritative server
│   ├── src/
│   │   ├── sim/            # Fixed-timestep game loop, physics, collision, AI FSM
│   │   ├── net/            # WebSocket connection manager & message router
│   │   ├── db/             # Optional cold-path persistence layer
│   │   └── index.ts
│   └── package.json
├── shared/                 # Shared TypeScript interfaces, constants, protocol types
│   ├── constants.ts        # Grid dimensions, tick rate, entity stats
│   └── protocol.ts         # Client-to-server & server-to-client message types
├── PROJECT_CONTEXT.md      # Architecture & sprint context
└── README.md               # Setup instructions, architecture diagram, live demo link

```

---

## 5. 7-Day Build Roadmap

* **Day 1:** Monorepo scaffold (`client/`, `server/`, `shared/`), destructible cave grid, local WASD movement, and mouse aiming.
* **Day 2:** Authoritative Node.js `ws` server, `20Hz` simulation tick loop, and real-time multi-client player movement/aim sync.
* **Day 3:** Server-side projectile lifecycle, fire-rate cooldowns, bullet-vs-tile collisions, rock/ore HP, and resource collection.
* **Day 4:** Monster spawning and finite-state-machine AI (`IDLE` -> `CHASE` -> `ATTACK`), combat damage, and player respawn/extraction loop.
* **Day 5:** React HUD overlay (HP, shared gold, weapon upgrades) + optional PostgreSQL/SQLite persistence for player records.
* **Day 6:** Client-side position interpolation (smoothing `20Hz` server updates into `60fps` visuals), disconnect handling, and visual feedback (hit flashes, screen shake).
* **Day 7:** Dockerize application, deploy live demo, finalize architectural diagram and documentation in `README.md`.

---

## 6. Collaboration Guidelines for AI Assistants

* **Keep it modular and debuggable:** Favor clear TypeScript interfaces, small pure functions, and readable data structures over heavy frameworks or premature abstractions.
* **Highlight architectural trade-offs:** Briefly explain engineering decisions (e.g., snapshot delta compression vs. full state broadcast, client-side prediction vs. pure server authority, grid vs. continuous AABB collision).
* **Build incrementally:** Follow the 7-day milestone sequence step by step with runnable checkpoints at each stage.

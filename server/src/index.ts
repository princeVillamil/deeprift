import Fastify from 'fastify';
import { TICK_RATE_HZ } from '@deeprift/shared';
import { World } from './sim/World.js';
import { GameLoop } from './sim/GameLoop.js';
import { WsManager } from './net/WsManager.js';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = '0.0.0.0';

const app = Fastify({ logger: true });

app.get('/health', async () => {
    return {
    ok: true,
    tickRateHz: TICK_RATE_HZ,
    };
});

const world = new World();
const wsManager = new WsManager(app.server, world, app.log);
const gameLoop = new GameLoop(world, (snapshot) => {
    wsManager.broadcastSnapshot(snapshot);
});

async function shutdown() {
    gameLoop.stop();
    wsManager.close();
    await app.close();
    process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

try {
    await app.listen({ port: PORT, host: HOST });
    gameLoop.start();
} catch (err) {
    app.log.error(err);
    process.exit(1);
}
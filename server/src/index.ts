import Fastify from 'fastify';
import { WebSocketServer } from 'ws';

import { TICK_MS, TICK_RATE_HZ } from '@deeprift/shared';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = '0.0.0.0'

const app = Fastify({ logger: true });

app.get('/health', async () =>{
    return {
        ok: true,
        tickRateHz: TICK_RATE_HZ,
    }
})

// Adding ws to Fastify's undelying Node http.Server (single-port http + ws)
const wss = new WebSocketServer({server: app.server})

wss.on('connection', (socket)=>{
    app.log.info('WebSocket client connected');

    socket.on('close', ()=>{
        app.log.info('WebSocket client disconnected');
    })
})

// Minimal 20Hz tick placeholder (will call World.tick())
let tick = 0;
const tickTimer = setInterval(()=>{
    tick += 1;
    // log once every 5 seconds (100 ticks at 20Hz) just to prove the loop is alive
    if (tick % (TICK_RATE_HZ * 5) == 0){
        app.log.info({tick}, "Simulation heartbeast");
    }
}, TICK_MS)

// Graceful shutdown so watch-mode restarts and containers exit cleanly 
async function shutdown(){
    clearInterval(tickTimer);
    wss.close()
    await app.close();
    process.exit(0)
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start listening
try {
    await app.listen({ port: PORT, host: HOST });
} catch (err){
    app.log.error(err);
    process.exit(1);
}
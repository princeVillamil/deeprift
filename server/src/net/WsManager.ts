import { randomUUID } from "node:crypto";
import type { Server as HttpServer } from "node:http"
import { WebSocket, WebSocketServer, type RawData } from "ws";
import type { ClientMessage, ServerMessage, ServerSnapshot } from "@deeprift/shared";
import type { World } from "../sim/World.js"; 

interface ClientConnection {
    playerId: string;
    socket: WebSocket;
    joined: boolean
}

interface Logger {
    info : (obj: unknown, msg?: string) => void;
    warn : (obj: unknown, msg?: string) => void;
}

export class WsManager {
    private wss: WebSocketServer
    private clients = new Map<WebSocket, ClientConnection>()

    constructor(
        httpServer: HttpServer,
        private world: World,
        private log?: Logger

    ){
        this.wss = new  WebSocketServer({ server: httpServer });
        this.wss.on('connection', this.onConnection);
    }

    broadcastSnapshot(snapshot: ServerSnapshot): void{
        if (this.clients.size === 0) return
        const payload = JSON.stringify(snapshot)

        for (const client of this.clients.values()){
            if (client.joined && client.socket.readyState === WebSocket.OPEN){
                client.socket.send(payload)
            }
        }
    }
    close(): void{
        for (const client of this.clients.values()){
            client.socket.close()
        }
        this.clients.clear()
        this.wss.close()
    }

    private onConnection = (socket: WebSocket): void => {
        const playerId = randomUUID()
        const client: ClientConnection = { playerId, socket, joined: false }
        this.clients.set(socket, client)

        socket.on('message', (raw) => this.onMessage(client, raw))
        socket.on('close', () => this.onClose(client));
        socket.on('error', (err) => {
          this.log?.warn({ playerId, err: err.message }, 'WebSocket error');
        });
    }
    private onMessage(client: ClientConnection, raw: RawData): void {
        const message = this.parseClientMessage(raw);
        if (!message) return;

        if (message.type === 'JOIN') {
        if (client.joined) return;
        client.joined = true;

        this.world.addPlayer(client.playerId, message.name);

        const welcome: ServerMessage = {
            type: 'WELCOME',
            playerId: client.playerId,
            gridWidth: this.world.grid.width,
            gridHeight: this.world.grid.height,
            tiles: this.world.getTilesSnapshot(),
        };
        this.send(client.socket, welcome);
        this.log?.info({ playerId: client.playerId, name: message.name }, 'Player joined');
        return;
        }

        if (!client.joined) return;
        this.world.queueInput(client.playerId, message);
    }

    private onClose(client: ClientConnection): void {
        this.clients.delete(client.socket);
        if (client.joined) {
        this.world.removePlayer(client.playerId);
        }
        this.log?.info({ playerId: client.playerId }, 'WebSocket disconnected');
    }

    private send(socket: WebSocket, message: ServerMessage): void {
        if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(message));
        }
    }

    private parseClientMessage(raw: RawData): ClientMessage | null {
        let data: unknown;
        try {
        data = JSON.parse(raw.toString());
        } catch {
        return null;
        }

        if (typeof data !== 'object' || data === null || !('type' in data)) {
        return null;
        }

        const msg = data as Record<string, unknown>;
        switch (msg.type) {
        case 'JOIN':
            return typeof msg.name === 'string'
            ? { type: 'JOIN', name: msg.name }
            : null;
        case 'MOVE':
            return typeof msg.seq === 'number' &&
            typeof msg.dx === 'number' &&
            typeof msg.dy === 'number'
            ? { type: 'MOVE', seq: msg.seq, dx: msg.dx, dy: msg.dy }
            : null;
        case 'AIM':
            return typeof msg.angle === 'number'
            ? { type: 'AIM', angle: msg.angle }
            : null;
        case 'SHOOT':
            return { type: 'SHOOT' };
        case 'MINE':
            return { type: 'MINE' };
        default:
            return null;
        }
    }



}
import type { ClientMessage, ServerMessage } from '@deeprift/shared';

export interface SocketHandlers {
    onMessage: (message: ServerMessage) => void;
    onStatusChange?: (status: string) => void;
}

export class SocketClient {
    private ws: WebSocket | null = null;

    connect(url: string, playerName: string, handlers: SocketHandlers): void {
    this.disconnect();
    handlers.onStatusChange?.('Connecting...');

    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
        handlers.onStatusChange?.('Connected');
        this.send({ type: 'JOIN', name: playerName });
    };

    ws.onmessage = (event) => {
        try {
        const parsed = JSON.parse(String(event.data)) as ServerMessage;
        handlers.onMessage(parsed);
        } catch {
        // Ignore malformed payloads
        }
    };

    ws.onclose = () => {
        if (this.ws === ws) {
        this.ws = null;
        handlers.onStatusChange?.('Disconnected');
        }
    };

    ws.onerror = () => {
        handlers.onStatusChange?.('Connection error');
    };
    }

    send(message: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(message));
    }
    }

    disconnect(): void {
    if (this.ws) {
        const ws = this.ws;
        this.ws = null;
        ws.close();
    }
    }
}
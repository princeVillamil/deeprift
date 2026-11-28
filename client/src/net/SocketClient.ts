import type { ClientMessage } from "@deeprift/shared";

export class SocketClient{
    private ws: WebSocket | null = null;

    connect(url: string): void{
        void url
    }

    send(message: ClientMessage): void {
        if (this.ws?.readyState === WebSocket.OPEN){
            this.ws.send(JSON.stringify(message))
        }
    }

    disconnect(): void{
        this.ws?.close()
        this.ws = null
    }
}
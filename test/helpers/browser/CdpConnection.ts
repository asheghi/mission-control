import type { CdpResponse, PendingCall } from "./types";

export class CdpConnection {
  private socket: WebSocket | null = null;
  private nextId = 0;
  private readonly pending = new Map<number, PendingCall>();
  private readonly listeners = new Map<string, Set<(params: Record<string, unknown>, sessionId: string | undefined) => void>>();

  static async open(url: string): Promise<CdpConnection> {
    const connection = new CdpConnection();
    const socket = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      socket.onopen = () => resolve();
      socket.onerror = () => reject(new Error(`could not connect to the browser at ${url}`));
    });
    socket.onmessage = (event) => connection.receive(String(event.data));
    connection.socket = socket;
    return connection;
  }

  private receive(raw: string): void {
    let message: CdpResponse;
    try {
      message = JSON.parse(raw) as CdpResponse;
    } catch {
      return;
    }
    if (message.id !== undefined) {
      const pending = this.pending.get(message.id);
      this.pending.delete(message.id);
      pending?.resolve(message);
      return;
    }
    if (message.method === undefined) return;
    for (const listener of this.listeners.get(message.method) ?? []) {
      listener(message.params ?? {}, message.sessionId);
    }
  }

  on(method: string, listener: (params: Record<string, unknown>, sessionId: string | undefined) => void): void {
    const existing = this.listeners.get(method) ?? new Set();
    existing.add(listener);
    this.listeners.set(method, existing);
  }

  once(method: string, sessionId: string): Promise<Record<string, unknown>> {
    return new Promise((resolve) => {
      const listener = (params: Record<string, unknown>, eventSession: string | undefined): void => {
        if (eventSession !== sessionId) return;
        this.listeners.get(method)?.delete(listener);
        resolve(params);
      };
      this.on(method, listener);
    });
  }

  call(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<CdpResponse> {
    const socket = this.socket;
    if (socket === null) return Promise.reject(new Error("the browser connection is closed"));
    const id = (this.nextId += 1);
    return new Promise((resolve) => {
      this.pending.set(id, { resolve, method });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId === undefined ? {} : { sessionId }) }));
    });
  }

  dispose(): void {
    this.socket?.close();
    this.socket = null;
    this.pending.clear();
    this.listeners.clear();
  }
}


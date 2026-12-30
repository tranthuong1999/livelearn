import type { ClientEvent, ServerEvent } from '@livelearn/shared';
import { http } from './http';

type Handler<T extends ServerEvent['type']> = (e: Extract<ServerEvent, { type: T }>) => void;

const handlers = new Map<string, Set<(e: ServerEvent) => void>>();
const readyHandlers = new Set<(reconnected: boolean) => void>();
const URL_WS = process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:4000/ws';

let socket: WebSocket | null = null;
let connId: string | null = null;
let attempts = 0;
let wanted = false;
let connectedBefore = false;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let generation = 0;

async function open() {
  const mine = ++generation;
  try {
    // Vé ngắn hạn: lấy qua /api (tự refresh token nếu hết hạn).
    const { ticket } = await http<{ ticket: string }>('/ws/ticket');
    if (!wanted || mine !== generation) return;
    const ws = new WebSocket(`${URL_WS}?ticket=${encodeURIComponent(ticket)}`);
    socket = ws;
    ws.onmessage = (m) => {
      const e = JSON.parse(m.data) as ServerEvent;
      if (e.type === 'hello') {
        connId = e.connId;
        attempts = 0;
        readyHandlers.forEach((h) => h(connectedBefore));
        connectedBefore = true;
      }
      handlers.get(e.type)?.forEach((h) => h(e));
    };
    ws.onclose = () => {
      if (mine !== generation) return;
      connId = null;
      retry();
    };
  } catch {
    if (mine === generation) retry();
  }
}

function retry() {
  if (!wanted) return;
  clearTimeout(retryTimer);
  // Exponential backoff, tối đa 15s.
  retryTimer = setTimeout(open, Math.min(1000 * 2 ** attempts++, 15_000));
}

export const realtime = {
  connect() {
    if (wanted) return;
    wanted = true;
    void open();
  },
  disconnect() {
    wanted = false;
    connectedBefore = false;
    generation++;
    clearTimeout(retryTimer);
    socket?.close();
    socket = null;
    connId = null;
  },
  get connId() {
    return connId;
  },
  send(e: ClientEvent) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(e));
  },
  on<T extends ServerEvent['type']>(type: T, handler: Handler<T>) {
    const set = handlers.get(type) ?? new Set();
    set.add(handler as (e: ServerEvent) => void);
    handlers.set(type, set);
    return () => {
      set.delete(handler as (e: ServerEvent) => void);
    };
  },
  /** Gọi mỗi lần socket sẵn sàng (ngay lập tức nếu đang sẵn sàng). */
  onReady(handler: (reconnected: boolean) => void) {
    readyHandlers.add(handler);
    if (connId) handler(false);
    return () => {
      readyHandlers.delete(handler);
    };
  },
};

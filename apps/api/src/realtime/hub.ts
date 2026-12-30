import { randomUUID } from 'node:crypto';
import type { ServerEvent } from '@livelearn/shared';

interface Conn {
  userId: string;
  send: (data: string) => void;
}

// Lưu trong bộ nhớ: đủ cho một instance. Chạy nhiều instance cần Redis pub/sub.
const conns = new Map<string, Conn>();
const rooms = new Map<string, Set<string>>();

export function addConn(userId: string, send: Conn['send']) {
  const connId = randomUUID();
  conns.set(connId, { userId, send });
  return connId;
}

export const connUser = (connId: string) => conns.get(connId)?.userId;
export const members = (room: string) => [...(rooms.get(room) ?? [])];
export const roomsOf = (connId: string) =>
  [...rooms].filter(([, set]) => set.has(connId)).map(([room]) => room);

export function join(room: string, connId: string) {
  const set = rooms.get(room) ?? new Set<string>();
  set.add(connId);
  rooms.set(room, set);
}

export function leave(room: string, connId: string) {
  const set = rooms.get(room);
  set?.delete(connId);
  if (set && set.size === 0) rooms.delete(room);
}

export function removeConn(connId: string) {
  const left = roomsOf(connId);
  left.forEach((r) => leave(r, connId));
  conns.delete(connId);
  return left;
}

export const closeRoom = (room: string) => rooms.delete(room);

export function sendToConn(connId: string, event: ServerEvent) {
  conns.get(connId)?.send(JSON.stringify(event));
}

export function sendToUser(userId: string, event: ServerEvent) {
  for (const [connId, c] of conns) if (c.userId === userId) sendToConn(connId, event);
}

export function broadcast(room: string, event: ServerEvent) {
  members(room).forEach((id) => sendToConn(id, event));
}

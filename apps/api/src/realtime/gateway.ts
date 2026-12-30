import type { Server } from 'node:http';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { WebSocketServer, type WebSocket } from 'ws';
import { z } from 'zod';
import type { ClassStatus } from '@livelearn/shared';
import { config } from '../config.js';
import { requireAuth } from '../middlewares/auth.js';
import { onCallDisconnect } from '../modules/calls/service.js';
import { classAccess, classRoom } from '../modules/classes/service.js';
import { userRefs } from '../modules/users/ref.js';
import * as hub from './hub.js';

// Secret riêng để vé WebSocket không dùng thay access token được.
const ticketSecret = () => `${config.JWT_SECRET}:ws`;

export const wsRouter = Router();
// Web lấy vé qua proxy /api (có cookie), rồi mở socket thẳng tới API.
wsRouter.get('/ticket', requireAuth, (req, res) => {
  res.json({ ticket: jwt.sign({}, ticketSecret(), { subject: req.auth!.userId, expiresIn: 30 }) });
});

const clientEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('signal'), room: z.string(), to: z.string(), data: z.unknown() }),
  z.object({ type: z.literal('class:join'), classId: z.string() }),
  z.object({ type: z.literal('class:leave'), classId: z.string() }),
]);

async function teacherConns(classId: string, userId: string) {
  const { session } = await classAccess(classId, userId);
  return hub.members(classRoom(classId)).filter((c) => hub.connUser(c) === String(session.teacherId));
}

async function joinClass(connId: string, userId: string, classId: string) {
  const room = classRoom(classId);
  await classAccess(classId, userId);
  hub.join(room, connId);
  // Đọc lại SAU khi vào phòng: thay đổi trước đó nằm trong bản đọc này, thay đổi sau đó đến qua broadcast.
  const { session, isTeacher, muted } = await classAccess(classId, userId);
  hub.sendToConn(connId, { type: 'class:status', classId, status: session.status as ClassStatus });
  if (muted) hub.sendToConn(connId, { type: 'class:moderation', classId, action: 'mute' });
  if (isTeacher) {
    const others = hub.members(room).filter((c) => hub.connUser(c) !== userId);
    const ref = await userRefs(others.map((c) => hub.connUser(c)));
    hub.sendToConn(connId, {
      type: 'class:peers',
      classId,
      peers: others.map((c) => ({ connId: c, user: ref(hub.connUser(c)) })),
    });
    return;
  }
  const ref = await userRefs([userId]);
  for (const t of await teacherConns(classId, userId)) {
    hub.sendToConn(t, { type: 'class:peer-joined', classId, connId, user: ref(userId) });
  }
}

async function onLeftRoom(room: string, connId: string, userId: string) {
  if (room.startsWith('call:')) return onCallDisconnect(room);
  const classId = room.slice('class:'.length);
  const { ClassSession } = await import('../models/learning.js');
  const session = await ClassSession.findById(classId).lean();
  const teacherLeft = String(session?.teacherId) === userId;
  hub.broadcast(
    room,
    teacherLeft ? { type: 'class:teacher-left', classId } : { type: 'class:peer-left', classId, connId },
  );
}

function onConnection(ws: WebSocket, userId: string) {
  const connId = hub.addConn(userId, (data) => ws.readyState === ws.OPEN && ws.send(data));
  hub.sendToConn(connId, { type: 'hello', connId });

  // Xử lý tuần tự để join/leave không chạy chéo nhau.
  let queue = Promise.resolve();
  ws.on('message', (raw) => {
    queue = queue.then(async () => {
      try {
        const e = clientEvent.parse(JSON.parse(String(raw)));
        if (e.type === 'signal') {
          // Chỉ chuyển tiếp giữa hai kết nối cùng nằm trong phòng.
          const inRoom = hub.members(e.room);
          if (inRoom.includes(connId) && inRoom.includes(e.to)) {
            hub.sendToConn(e.to, { type: 'signal', room: e.room, from: connId, data: e.data });
          }
        } else if (e.type === 'class:join') {
          await joinClass(connId, userId, e.classId);
        } else {
          const room = classRoom(e.classId);
          if (hub.members(room).includes(connId)) {
            hub.leave(room, connId);
            await onLeftRoom(room, connId, userId);
          }
        }
      } catch (err) {
        console.warn('ws message rejected:', (err as Error).message);
      }
    });
  });

  ws.on('close', () => {
    queue = queue.then(async () => {
      for (const room of hub.removeConn(connId)) await onLeftRoom(room, connId, userId).catch(console.error);
    });
  });
}

export function attachWs(server: Server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const alive = new WeakSet<WebSocket>();

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '', 'http://x');
    let userId: string;
    try {
      if (url.pathname !== '/ws') throw new Error('path');
      if (req.headers.origin && req.headers.origin !== config.CORS_ORIGIN) throw new Error('origin');
      userId = String((jwt.verify(url.searchParams.get('ticket') ?? '', ticketSecret()) as jwt.JwtPayload).sub);
    } catch {
      socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n');
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      alive.add(ws);
      ws.on('pong', () => alive.add(ws));
      onConnection(ws, userId);
    });
  });

  // Heartbeat: cắt kết nối chết (mất mạng không gửi close).
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) ws.terminate();
      else {
        alive.delete(ws);
        ws.ping();
      }
    }
  }, 30_000);
  server.on('close', () => clearInterval(timer));
  return wss;
}

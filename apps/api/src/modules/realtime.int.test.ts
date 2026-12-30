import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';

let mongod: MongoMemoryServer;
let server: Server;
let url: string;
const sockets: WebSocket[] = [];

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({ binary: { version: '6.0.14' } });
  process.env.MONGO_URI = mongod.getUri();
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';
  const { connectMongo } = await import('../db/mongo.js');
  const { createApp } = await import('../app.js');
  const { attachWs } = await import('../realtime/gateway.js');
  await connectMongo(process.env.MONGO_URI);
  server = createServer(createApp());
  attachWs(server);
  await new Promise<void>((r) => server.listen(0, r));
  url = `ws://localhost:${(server.address() as AddressInfo).port}/ws`;
}, 120_000);

afterAll(async () => {
  sockets.forEach((s) => s.terminate());
  server?.close();
  await mongoose.disconnect();
  await mongod?.stop();
});

async function user(name: string, role: 'student' | 'teacher' = 'student') {
  const http = request.agent(server);
  const res = await http
    .post('/api/auth/register')
    .send({ email: `${name}@test.com`, password: 'password123', displayName: name, role })
    .expect(201);
  const { ticket } = (await http.get('/api/ws/ticket').expect(200)).body;
  const ws = new WebSocket(`${url}?ticket=${ticket}`);
  sockets.push(ws);
  const inbox: any[] = [];
  ws.on('message', (d) => inbox.push(JSON.parse(String(d))));
  const next = async (type: string, match: (e: any) => boolean = () => true) => {
    for (let i = 0; i < 100; i++) {
      const idx = inbox.findIndex((e) => e.type === type && match(e));
      if (idx >= 0) return inbox.splice(idx, 1)[0];
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`${name}: no ${type} event`);
  };
  const connId: string = (await next('hello')).connId;
  const send = (e: object) => ws.send(JSON.stringify(e));
  return { http, ws, id: res.body.user.id as string, connId, next, send, inbox };
}

describe('realtime', () => {
  it('rejects a socket without a ticket', async () => {
    const ws = new WebSocket(url);
    await new Promise<void>((r) => ws.on('error', () => r()));
  });

  it('chat: delivers, counts unread, dedupes retries, paginates, blocks outsiders', async () => {
    const [a, b, c] = [await user('alice'), await user('bob'), await user('carol')];
    const { id } = (await a.http.post('/api/conversations').send({ userId: b.id }).expect(200)).body;
    expect((await b.http.post('/api/conversations').send({ userId: a.id })).body.id).toBe(id);

    const msg = { text: 'hello', clientId: 'client-id-1' };
    await a.http.post(`/api/conversations/${id}/messages`).send(msg).expect(201);
    await a.http.post(`/api/conversations/${id}/messages`).send(msg).expect(200);
    expect((await b.next('message')).message.text).toBe('hello');
    expect((await b.http.get('/api/conversations')).body.conversations[0].unread).toBe(1);
    await b.http.post(`/api/conversations/${id}/read`).expect(204);
    expect((await b.http.get('/api/conversations')).body.conversations[0].unread).toBe(0);

    for (let i = 0; i < 35; i++) {
      await a.http.post(`/api/conversations/${id}/messages`).send({ text: `m${i}`, clientId: `client-x-${i}` });
    }
    const page1 = (await a.http.get(`/api/conversations/${id}/messages`)).body;
    const page2 = (await a.http.get(`/api/conversations/${id}/messages?before=${page1.nextCursor}`)).body;
    expect(page1.messages).toHaveLength(30);
    expect(page2.messages).toHaveLength(6);
    expect(page2.nextCursor).toBeNull();
    await c.http.get(`/api/conversations/${id}/messages`).expect(404);
  });

  it('call: ringing → connected, relays signals only inside the call, ends on disconnect', async () => {
    const [a, b, c] = [await user('dan'), await user('erin'), await user('frank')];
    const { call } = (await a.http.post('/api/calls').send({ calleeId: b.id, connId: a.connId }).expect(201)).body;
    expect((await b.next('call')).call.status).toBe('ringing');
    await c.http.post('/api/calls').send({ calleeId: b.id, connId: c.connId }).expect(409);
    await c.http.post(`/api/calls/${call.id}/accept`).send({ connId: c.connId }).expect(409);
    await b.http.post(`/api/calls/${call.id}/accept`).send({ connId: b.connId }).expect(200);
    const accepted = await a.next('call', (e) => e.call.status === 'connected');
    expect(accepted.peerConnId).toBe(b.connId);

    const room = `call:${call.id}`;
    c.send({ type: 'signal', room, to: b.connId, data: 'evil' });
    a.send({ type: 'signal', room, to: b.connId, data: 'offer' });
    expect((await b.next('signal')).data).toBe('offer');
    expect(b.inbox.some((e) => e.type === 'signal')).toBe(false);

    a.ws.close();
    expect((await b.next('call', (e) => e.call.status === 'ended')).call.id).toBe(call.id);
  });

  it('class: enrollment gate, peers, chat, mute, kick', async () => {
    const t = await user('teach', 'teacher');
    const s = await user('stud');
    const course = (
      await t.http.post('/api/courses').send({
        title: 'Live course',
        description: 'A description long enough',
        level: 'beginner',
        lessons: [{ title: 'L1', type: 'video', skill: 'reading', content: '' }],
      })
    ).body.id;
    const classId = (
      await t.http
        .post('/api/classes')
        .send({ courseId: course, title: 'Live', scheduledAt: new Date().toISOString() })
        .expect(201)
    ).body.id;

    await s.http.get(`/api/classes/${classId}`).expect(403);
    await s.http.post(`/api/courses/${course}/enroll`).expect(204);
    await s.http.post(`/api/classes/${classId}/start`).expect(403);
    await t.http.post(`/api/classes/${classId}/start`).expect(204);
    expect((await s.next('notify')).classId).toBe(classId);

    t.send({ type: 'class:join', classId });
    expect((await t.next('class:peers')).peers).toEqual([]);
    s.send({ type: 'class:join', classId });
    // Vào phòng sau khi lớp đã bắt đầu vẫn phải biết trạng thái hiện tại.
    expect((await s.next('class:status')).status).toBe('live');
    expect((await t.next('class:peer-joined')).connId).toBe(s.connId);

    await s.http.post(`/api/classes/${classId}/messages`).send({ kind: 'question', text: 'Why?' }).expect(201);
    const q = await t.next('class:message');
    await t.http.post(`/api/classes/${classId}/messages/${q.message.id}/pin`).expect(204);
    expect((await s.next('class:message', (e) => e.message.pinned)).message.text).toBe('Why?');

    await t.http.post(`/api/classes/${classId}/participants/${s.id}`).send({ action: 'mute' }).expect(204);
    await s.http.post(`/api/classes/${classId}/messages`).send({ kind: 'chat', text: 'x' }).expect(403);
    await t.http.post(`/api/classes/${classId}/participants/${s.id}`).send({ action: 'kick' }).expect(204);
    expect((await t.next('class:peer-left')).connId).toBe(s.connId);
    await s.http.get(`/api/classes/${classId}`).expect(403);
  });
});

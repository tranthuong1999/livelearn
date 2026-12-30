import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let mongod: MongoMemoryServer;
let app: import('express').Express;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({ binary: { version: '6.0.14' } });
  process.env.MONGO_URI = mongod.getUri();
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';
  const { connectMongo } = await import('../../db/mongo.js');
  const { createApp } = await import('../../app.js');
  await connectMongo(process.env.MONGO_URI);
  app = createApp();
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongod?.stop();
});

const creds = { email: 'A@Test.com', password: 'password123', displayName: 'Alice' };

describe('auth flow', () => {
  const agent = () => request.agent(app);

  it('registers, sets cookies and rejects duplicate email', async () => {
    const a = agent();
    const res = await a.post('/api/auth/register').send(creds).expect(201);
    expect(res.body.user.email).toBe('a@test.com');
    expect(res.body.user.role).toBe('student');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(String(res.headers['set-cookie'])).toMatch(/ll_access=.*HttpOnly/);
    // Middleware web cần cookie đánh dấu phiên ở path "/", vì refresh cookie chỉ gửi tới /api/auth.
    expect(String(res.headers['set-cookie'])).toMatch(/ll_session=1;[^,]*Path=\/;/);
    await a.get('/api/auth/me').expect(200);
    await request(app).post('/api/auth/register').send(creds).expect(409);
  });

  it('cannot self-register as admin', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...creds, email: 'x@test.com', role: 'admin' });
    expect(res.status).toBe(400);
  });

  it('requires the invite code for teachers when configured, and limits bad logins', async () => {
    const { config } = await import('../../config.js');
    config.TEACHER_INVITE_CODE = 'sensei-code';
    const teacher = { ...creds, email: 'sensei@test.com', role: 'teacher' };
    await request(app).post('/api/auth/register').send(teacher).expect(403);
    await request(app).post('/api/auth/register').send({ ...teacher, inviteCode: 'nope' }).expect(403);
    await request(app).post('/api/auth/register').send({ ...teacher, inviteCode: 'sensei-code' }).expect(201);
    config.TEACHER_INVITE_CODE = undefined;

    const bad = { email: 'brute@test.com', password: 'wrongpass1' };
    for (let i = 0; i < 10; i++) await request(app).post('/api/auth/login').send(bad).expect(401);
    await request(app).post('/api/auth/login').send(bad).expect(429);
  });

  it('logs in, rejects bad password, protects /me', async () => {
    await request(app).get('/api/auth/me').expect(401);
    await request(app).post('/api/auth/login').send({ email: creds.email, password: 'wrongpass1' }).expect(401);
    const a = agent();
    await a.post('/api/auth/login').send({ email: creds.email, password: creds.password }).expect(200);
    const me = await a.get('/api/auth/me').expect(200);
    expect(me.body.user.displayName).toBe('Alice');
  });

  it('rotates refresh token and detects reuse', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: creds.email, password: creds.password })
      .expect(200);
    const cookies = login.headers['set-cookie'] as unknown as string[];
    const old = cookies.find((c) => c.startsWith('ll_refresh='))!.split(';')[0]!;

    const r1 = await request(app).post('/api/auth/refresh').set('Cookie', old).expect(200);
    const fresh = (r1.headers['set-cookie'] as unknown as string[])
      .find((c) => c.startsWith('ll_refresh='))!
      .split(';')[0]!;
    expect(fresh).not.toBe(old);

    // Tab khác refresh cùng lúc: trong thời gian grace vẫn được chấp nhận.
    await request(app).post('/api/auth/refresh').set('Cookie', old).expect(200);

    // Hết grace mà dùng lại token cũ => bị từ chối và thu hồi mọi phiên.
    await mongoose.model('RefreshToken').updateMany(
      { rotated: true },
      { revokedAt: new Date(Date.now() - 60_000) },
    );
    await request(app).post('/api/auth/refresh').set('Cookie', old).expect(401);
    await request(app).post('/api/auth/refresh').set('Cookie', fresh).expect(401);
  });

  it('logout revokes refresh token', async () => {
    const a = agent();
    const login = await a.post('/api/auth/login').send({ email: creds.email, password: creds.password });
    const rt = (login.headers['set-cookie'] as unknown as string[])
      .find((c) => c.startsWith('ll_refresh='))!
      .split(';')[0]!;
    await a.post('/api/auth/logout').set('Cookie', rt).expect(204);
    await request(app).post('/api/auth/refresh').set('Cookie', rt).expect(401);
  });

  it('refresh-redirect blocks open redirect', async () => {
    const res = await request(app).get('/api/auth/refresh-redirect?next=//evil.com');
    expect(res.status).toBe(302);
    expect(res.headers.location).not.toContain('evil.com');
  });
});

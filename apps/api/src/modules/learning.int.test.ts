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
  const { connectMongo } = await import('../db/mongo.js');
  const { createApp } = await import('../app.js');
  const { PlacementTest } = await import('../models/placement.js');
  const { questions } = await import('../db/seed-data.js');
  await connectMongo(process.env.MONGO_URI);
  await PlacementTest.create({ slug: 'english-placement', title: 't', durationSec: 600, questions });
  app = createApp();
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongod?.stop();
});

async function signUp(email: string, role: 'student' | 'teacher') {
  const a = request.agent(app);
  await a.post('/api/auth/register').send({ email, password: 'password123', displayName: email, role }).expect(201);
  return a;
}

const course = {
  title: 'Course A',
  description: 'A description long enough',
  level: 'beginner',
  lessons: [{ title: 'Lesson 1', type: 'reading', skill: 'grammar', content: 'secret' }],
  firstClass: { title: '', scheduledAt: new Date(Date.now() + 3600_000).toISOString(), durationMin: 60 },
};

describe('learning flow', () => {
  it('teacher creates, student enrolls, completes once, sees schedule', async () => {
    const teacher = await signUp('t@test.com', 'teacher');
    const student = await signUp('s@test.com', 'student');
    await student.post('/api/courses').send(course).expect(403);
    const { body } = await teacher.post('/api/courses').send(course).expect(201);
    const url = `/api/courses/${body.id}`;

    let detail = (await student.get(url).expect(200)).body.course;
    expect(detail.lessons[0].content).toBe('');
    const lessonUrl = `${url}/lessons/${detail.lessons[0].id}/complete`;
    await student.post(lessonUrl).expect(403);

    await student.post(`${url}/enroll`).expect(204);
    await student.post(`${url}/enroll`).expect(204);
    await student.post(lessonUrl).expect(204);
    await student.post(lessonUrl).expect(204);

    detail = (await student.get(url).expect(200)).body.course;
    expect(detail).toMatchObject({ enrolled: true, progressPct: 100 });
    expect(detail.lessons[0].content).toBe('secret');
    expect((await student.get('/api/auth/me')).body.user.points).toBe(10);
    expect((await student.get('/api/courses/schedule')).body.classes).toHaveLength(1);
  });

  it('placement test: hides answers, autosaves, resumes, scores once', async () => {
    const s = await signUp('p@test.com', 'student');
    const first = (await s.post('/api/tests/attempts').expect(200)).body;
    expect(first.questions[0]).not.toHaveProperty('answer');
    await s
      .put(`/api/tests/attempts/${first.attemptId}/answers`)
      .send({ questionId: first.questions[0].id, answer: ' GOES ' })
      .expect(204);

    const again = (await s.post('/api/tests/attempts').expect(200)).body;
    expect(again.attemptId).toBe(first.attemptId);
    expect(again.answers[first.questions[0].id]).toBe(' GOES ');

    await s.post(`/api/tests/attempts/${first.attemptId}/submit`).expect(204);
    await s.post(`/api/tests/attempts/${first.attemptId}/submit`).expect(204);
    const { result } = (await s.get('/api/tests/result').expect(200)).body;
    expect(result.totalScore).toBe(10);
    expect(result.path.length).toBeGreaterThan(0);
    expect((await s.get('/api/auth/me')).body.user.points).toBe(10);

    const retry = (await s.post('/api/tests/attempts').expect(200)).body;
    expect(retry.attemptId).not.toBe(first.attemptId);
    await s
      .put(`/api/tests/attempts/${retry.attemptId}/answers`)
      .send({ questionId: retry.questions[0].id, answer: 'goes' })
      .expect(204);
    await s.post(`/api/tests/attempts/${retry.attemptId}/submit`).expect(204);
    expect((await s.get('/api/auth/me')).body.user.points).toBe(10);

    const other = await signUp('o@test.com', 'student');
    await other.post(`/api/tests/attempts/${first.attemptId}/submit`).expect(404);
  });
});

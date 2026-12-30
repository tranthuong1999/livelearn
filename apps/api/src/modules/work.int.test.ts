import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { placeBefore } from './boards/position.js';

let mongod: MongoMemoryServer;
let app: import('express').Express;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create({ binary: { version: '6.0.14' } });
  process.env.MONGO_URI = mongod.getUri();
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';
  const { connectMongo } = await import('../db/mongo.js');
  const { createApp } = await import('../app.js');
  await connectMongo(process.env.MONGO_URI);
  app = createApp();
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongod?.stop();
});

async function user(name: string, role: 'student' | 'teacher' | 'admin' = 'student') {
  const a = request.agent(app);
  const email = `${name}@test.com`;
  const res = await a
    .post('/api/auth/register')
    .send({ email, password: 'password123', displayName: name, role: role === 'admin' ? 'student' : role })
    .expect(201);
  if (role === 'admin') {
    await mongoose.model('User').updateOne({ email }, { role: 'admin' });
    await a.post('/api/auth/login').send({ email, password: 'password123' }).expect(200);
  }
  return Object.assign(a, { id: res.body.user.id as string });
}

const course = (title: string) => ({
  title,
  description: 'A description long enough',
  level: 'beginner',
  lessons: [
    { title: `${title} grammar`, type: 'reading', skill: 'grammar', content: '' },
    { title: `${title} reading`, type: 'reading', skill: 'reading', content: '' },
  ],
});

describe('positions', () => {
  it('inserts between neighbours and asks to renumber when the gap vanishes', () => {
    const list = [{ id: 'a', position: 10 }, { id: 'b', position: 20 }];
    expect(placeBefore(list, 'b').position).toBe(15);
    expect(placeBefore(list, 'a').position).toBeLessThan(10);
    expect(placeBefore(list, null).position).toBeGreaterThan(20);
    expect(placeBefore([{ id: 'a', position: 1 }, { id: 'b', position: 1 + 1e-9 }], 'b').renumber).toBe(true);
  });
});

describe('admin tags', () => {
  it('is admin only, bulk tags, filters AND across categories and OR within', async () => {
    const admin = await user('root', 'admin');
    const teacher = await user('tt', 'teacher');
    await teacher.get('/api/admin/tags').expect(403);
    await teacher.post('/api/courses').send(course('Tagged')).expect(201);

    const tag = async (name: string, category: string) =>
      (await admin.post('/api/admin/tags').send({ name, category }).expect(201)).body.id as string;
    const grammar = await tag('Grammar', 'skill');
    const reading = await tag('Reading', 'skill');
    const easy = await tag('Easy', 'difficulty');
    await admin.post('/api/admin/tags').send({ name: 'grammar', category: 'skill' }).expect(409);

    const all = (await admin.get('/api/admin/lessons').expect(200)).body.lessons;
    const [g, r] = [all[0].id, all[1].id];
    await admin.post('/api/admin/lessons/tags').send({ lessonIds: [g], add: [grammar, easy] }).expect(204);
    await admin.post('/api/admin/lessons/tags').send({ lessonIds: [r], add: [reading] }).expect(204);

    const find = async (tags: string[]) =>
      (await admin.get(`/api/admin/lessons?tags=${tags.join(',')}`)).body.total;
    expect(await find([grammar, reading])).toBe(2);
    expect(await find([grammar, reading, easy])).toBe(1);
    await admin.delete(`/api/admin/tags/${easy}`).expect(204);
    const after = (await admin.get('/api/admin/lessons')).body.lessons;
    expect(after[0].tagIds).toEqual([grammar]);
  });
});

describe('assignments', () => {
  it('create, submit, resubmit, grade, then lock', async () => {
    const t = await user('teach2', 'teacher');
    const s = await user('stud2');
    const outsider = await user('out2');
    const courseId = (await t.post('/api/courses').send(course('Homework'))).body.id;
    await s.post('/api/assignments').send({ courseId, title: 'HW 1' }).expect(403);
    const { id } = (await t.post('/api/assignments').send({ courseId, title: 'HW 1', maxScore: 10 }).expect(201)).body;

    await outsider.put(`/api/assignments/${id}/submission`).send({ content: 'x' }).expect(403);
    await s.post(`/api/courses/${courseId}/enroll`).expect(204);
    await s.put(`/api/assignments/${id}/submission`).send({ content: 'first' }).expect(204);
    await s.put(`/api/assignments/${id}/submission`).send({ content: 'second' }).expect(204);
    await s.get(`/api/assignments/${id}/submissions`).expect(403);
    const [sub] = (await t.get(`/api/assignments/${id}/submissions`).expect(200)).body.submissions;
    expect(sub.content).toBe('second');

    const grade = `/api/assignments/${id}/submissions/${sub.id}/grade`;
    await t.put(grade).send({ score: 11 }).expect(400);
    await t.put(grade).send({ score: 8, feedback: 'good' }).expect(204);
    await s.put(`/api/assignments/${id}/submission`).send({ content: 'third' }).expect(409);
    const [mine] = (await s.get('/api/assignments')).body.assignments;
    expect(mine.mine).toMatchObject({ score: 8, feedback: 'good', content: 'second' });
  });
});

describe('kanban', () => {
  it('enforces roles and keeps order after moves', async () => {
    const owner = await user('own');
    const viewer = await user('view');
    const stranger = await user('nobody');
    const { id } = (await owner.post('/api/boards').send({ title: 'B' }).expect(201)).body;
    const url = `/api/boards/${id}`;
    await stranger.get(url).expect(404);
    await owner.post(`${url}/members`).send({ userId: viewer.id, role: 'viewer' }).expect(204);

    const load = async () => (await owner.get(url)).body.board;
    const [todo, , done] = (await load()).columns;
    await viewer.post(`${url}/cards`).send({ columnId: todo.id, title: 'no' }).expect(403);
    for (const title of ['one', 'two', 'three']) {
      await owner.post(`${url}/cards`).send({ columnId: todo.id, title }).expect(201);
    }
    let cards = (await load()).cards;
    const byTitle = (t: string) => cards.find((c: any) => c.title === t).id;
    await owner.post(`${url}/cards/${byTitle('three')}/move`).send({ columnId: todo.id, beforeId: byTitle('one') }).expect(204);
    await owner.post(`${url}/cards/${byTitle('one')}/move`).send({ columnId: done.id, beforeId: null }).expect(204);
    cards = (await load()).cards;
    expect(cards.filter((c: any) => c.columnId === todo.id).map((c: any) => c.title)).toEqual(['three', 'two']);

    await owner.post(`${url}/columns/${done.id}/move`).send({ beforeId: todo.id }).expect(204);
    expect((await load()).columns[0].title).toBe('Done');
    await owner.patch(`${url}/cards/${byTitle('two')}`).send({ assigneeId: stranger.id }).expect(400);
    await viewer.delete(url).expect(403);
  });
});

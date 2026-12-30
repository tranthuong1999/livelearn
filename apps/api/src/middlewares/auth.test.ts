import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';

process.env.MONGO_URI = 'mongodb://x';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';

const { requireAuth, requireRole } = await import('./auth.js');

const run = (mw: any, req: any) => {
  const next = vi.fn();
  mw(req, {}, next);
  return next.mock.calls[0]?.[0];
};

describe('requireAuth', () => {
  it('rejects when cookie missing', () => {
    expect(run(requireAuth, { cookies: {} }).status).toBe(401);
  });
  it('rejects bad token', () => {
    expect(run(requireAuth, { cookies: { ll_access: 'nope' } }).status).toBe(401);
  });
  it('accepts valid token and sets req.auth', () => {
    const token = jwt.sign({ role: 'teacher' }, process.env.JWT_SECRET!, { subject: 'abc' });
    const req: any = { cookies: { ll_access: token } };
    expect(run(requireAuth, req)).toBeUndefined();
    expect(req.auth).toEqual({ userId: 'abc', role: 'teacher' });
  });
});

describe('requireRole', () => {
  it('blocks other roles', () => {
    expect(run(requireRole('admin'), { auth: { userId: 'u1', role: 'student' } }).status).toBe(403);
  });
  it('allows listed role', () => {
    expect(run(requireRole('admin', 'teacher'), { auth: { userId: 'u1', role: 'teacher' } })).toBeUndefined();
  });
});

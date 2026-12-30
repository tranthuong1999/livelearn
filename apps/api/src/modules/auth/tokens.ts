import { createHash, randomBytes } from 'node:crypto';
import type { Response } from 'express';
import jwt from 'jsonwebtoken';
import { ACCESS_COOKIE, REFRESH_COOKIE, SESSION_COOKIE, type Role } from '@livelearn/shared';
import { config, isProd } from '../../config.js';

export const ACCESS_TTL_SEC = 15 * 60;
export const REFRESH_TTL_SEC = 30 * 24 * 60 * 60;

export const signAccess = (userId: string, role: Role) =>
  jwt.sign({ role }, config.JWT_SECRET, { subject: userId, expiresIn: ACCESS_TTL_SEC });

export const newRefreshToken = () => randomBytes(48).toString('base64url');
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

const base = { httpOnly: true, sameSite: 'lax' as const, secure: isProd };

export function setAuthCookies(res: Response, access: string, refresh: string) {
  res.cookie(ACCESS_COOKIE, access, { ...base, path: '/', maxAge: ACCESS_TTL_SEC * 1000 });
  res.cookie(SESSION_COOKIE, '1', { ...base, path: '/', maxAge: REFRESH_TTL_SEC * 1000 });
  // Refresh cookie chỉ gửi tới endpoint auth.
  res.cookie(REFRESH_COOKIE, refresh, {
    ...base,
    path: '/api/auth',
    maxAge: REFRESH_TTL_SEC * 1000,
  });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, { ...base, path: '/' });
  res.clearCookie(SESSION_COOKIE, { ...base, path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: '/api/auth' });
}

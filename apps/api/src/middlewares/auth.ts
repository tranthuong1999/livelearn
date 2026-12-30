import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { ACCESS_COOKIE, type AccessTokenPayload, type Role } from '@livelearn/shared';
import { config } from '../config.js';
import { HttpError } from './error.js';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: { userId: string; role: Role };
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.cookies?.[ACCESS_COOKIE];
  if (!token) return next(new HttpError(401, 'Unauthenticated'));
  try {
    const p = jwt.verify(token, config.JWT_SECRET) as AccessTokenPayload;
    req.auth = { userId: p.sub, role: p.role };
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired token', 'TOKEN_EXPIRED'));
  }
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      return next(new HttpError(403, 'Forbidden'));
    }
    next();
  };

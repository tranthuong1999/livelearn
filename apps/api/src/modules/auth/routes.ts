import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { REFRESH_COOKIE, loginSchema, registerSchema } from '@livelearn/shared';
import { requireAuth } from '../../middlewares/auth.js';
import * as svc from './service.js';
import { clearAuthCookies, setAuthCookies } from './tokens.js';

export const authRouter = Router();

const wrap =
  (fn: (req: any, res: any) => Promise<void>) =>
  (req: any, res: any, next: any) =>
    fn(req, res).catch(next);

// Chống dò mật khẩu: đếm lần đăng nhập SAI theo email (sau proxy của Next, IP không đủ tin cậy).
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => String(req.body?.email ?? '').toLowerCase().slice(0, 200),
  message: { error: 'Too many attempts, try again later', code: 'RATE_LIMITED' },
});

authRouter.post(
  '/register',
  wrap(async (req, res) => {
    const s = await svc.register(registerSchema.parse(req.body));
    setAuthCookies(res, s.access, s.refresh);
    res.status(201).json({ user: s.user });
  }),
);

authRouter.post(
  '/login',
  loginLimiter,
  wrap(async (req, res) => {
    const s = await svc.login(loginSchema.parse(req.body));
    setAuthCookies(res, s.access, s.refresh);
    res.json({ user: s.user });
  }),
);

authRouter.post(
  '/refresh',
  wrap(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) {
      res.status(401).json({ error: 'No refresh token' });
      return;
    }
    const s = await svc.refresh(token);
    setAuthCookies(res, s.access, s.refresh);
    res.json({ user: s.user });
  }),
);

/**
 * Dùng cho middleware Next: access token hết hạn => redirect qua đây để cấp lại rồi quay về trang cũ.
 * Chỉ cho phép đường dẫn nội bộ (chống open redirect).
 */
authRouter.get(
  '/refresh-redirect',
  wrap(async (req, res) => {
    const next = String(req.query.next ?? '/');
    const safe = next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') ? next : '/';
    try {
      const token = req.cookies?.[REFRESH_COOKIE];
      if (!token) throw new Error('no token');
      const s = await svc.refresh(token);
      setAuthCookies(res, s.access, s.refresh);
      res.redirect(302, safe);
    } catch {
      clearAuthCookies(res);
      res.redirect(302, `/login?next=${encodeURIComponent(safe)}`);
    }
  }),
);

authRouter.post(
  '/logout',
  wrap(async (req, res) => {
    await svc.logout(req.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(res);
    res.status(204).end();
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  wrap(async (req, res) => {
    res.json({ user: await svc.getPublicUser(req.auth!.userId) });
  }),
);

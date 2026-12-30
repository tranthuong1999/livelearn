import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { REFRESH_COOKIE, changePasswordSchema, updateProfileSchema } from '@livelearn/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { HttpError } from '../../middlewares/error.js';
import { RefreshToken } from '../../models/RefreshToken.js';
import { User } from '../../models/User.js';
import { wrap } from '../../utils/http.js';
import { getPublicUser } from '../auth/service.js';

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.get(
  '/ranking',
  wrap(async (_req, res) => {
    const users = await User.find({ points: { $gt: 0 } }, { displayName: 1, points: 1 })
      .sort({ points: -1, _id: 1 })
      .limit(20)
      .lean();
    res.json({
      ranking: users.map((u) => ({ id: u._id.toString(), displayName: u.displayName, points: u.points })),
    });
  }),
);

/** Tìm người để chat/gọi. Không trả email. */
usersRouter.get(
  '/search',
  wrap(async (req, res) => {
    const q = String(req.query.q ?? '').trim().slice(0, 50);
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const users = q
      ? await User.find(
          { _id: { $ne: req.auth!.userId }, displayName: { $regex: escaped, $options: 'i' } },
          { displayName: 1 },
        )
          .limit(10)
          .lean()
      : [];
    res.json({ users: users.map((u) => ({ id: u._id.toString(), displayName: u.displayName })) });
  }),
);

usersRouter.patch(
  '/me',
  wrap(async (req, res) => {
    await User.updateOne({ _id: req.auth!.userId }, updateProfileSchema.parse(req.body));
    res.json({ user: await getPublicUser(req.auth!.userId) });
  }),
);

/** Đổi mật khẩu => đăng xuất mọi thiết bị (access token hiện tại còn hiệu lực tối đa 15 phút). */
usersRouter.post(
  '/me/password',
  wrap(async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const user = await User.findById(req.auth!.userId);
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new HttpError(400, 'Current password is wrong', 'BAD_PASSWORD');
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    await RefreshToken.deleteMany({ userId: user._id });
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
    res.status(204).end();
  }),
);

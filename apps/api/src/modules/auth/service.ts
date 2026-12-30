import bcrypt from 'bcryptjs';
import { isValidObjectId } from 'mongoose';
import type { LoginInput, PublicUser, RegisterInput } from '@livelearn/shared';
import { config, isProd } from '../../config.js';
import { HttpError } from '../../middlewares/error.js';
import { RefreshToken } from '../../models/RefreshToken.js';
import { User, type UserDoc } from '../../models/User.js';
import { REFRESH_TTL_SEC, hashToken, newRefreshToken, signAccess } from './tokens.js';

const toPublic = (u: UserDoc): PublicUser => ({
  id: u._id.toString(),
  email: u.email,
  displayName: u.displayName,
  avatarUrl: u.avatarUrl ?? null,
  role: u.role as PublicUser['role'],
  locale: u.locale as PublicUser['locale'],
  points: u.points,
});

async function issueSession(user: UserDoc) {
  const refresh = newRefreshToken();
  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(refresh),
    expiresAt: new Date(Date.now() + REFRESH_TTL_SEC * 1000),
  });
  return {
    user: toPublic(user),
    access: signAccess(user._id.toString(), user.role as PublicUser['role']),
    refresh,
  };
}

function assertTeacherAllowed(code: string | undefined) {
  const expected = config.TEACHER_INVITE_CODE;
  if (expected ? code !== expected : isProd) {
    throw new HttpError(403, 'A valid teacher invite code is required', 'INVITE_REQUIRED');
  }
}

export async function register(input: RegisterInput) {
  if (input.role === 'teacher') assertTeacherAllowed(input.inviteCode);
  const passwordHash = await bcrypt.hash(input.password, 10);
  try {
    const user = await User.create({
      email: input.email,
      passwordHash,
      displayName: input.displayName,
      role: input.role,
    });
    return issueSession(user.toObject());
  } catch (e) {
    if ((e as { code?: number }).code === 11000) {
      throw new HttpError(409, 'Email already registered', 'EMAIL_TAKEN');
    }
    throw e;
  }
}

// Hash hợp lệ để so sánh khi không có user, tránh lộ email tồn tại qua thời gian phản hồi.
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

export async function login(input: LoginInput) {
  const user = await User.findOne({ email: input.email.toLowerCase() }).lean();
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Invalid email or password', 'BAD_CREDENTIALS');
  return issueSession(user);
}

// Nhiều tab có thể refresh cùng lúc bằng cùng một token.
const REUSE_GRACE_MS = 10_000;

/** Rotation: token cũ bị thu hồi, cấp token mới. Dùng lại token đã thu hồi => thu hồi toàn bộ phiên. */
export async function refresh(token: string) {
  const tokenHash = hashToken(token);
  // Thu hồi nguyên tử: chỉ một request đồng thời "thắng", các request còn lại rơi vào grace.
  const claimed = await RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { revokedAt: new Date(), rotated: true },
  );
  const row = claimed ?? (await RefreshToken.findOne({ tokenHash }));
  if (!row) throw new HttpError(401, 'Invalid refresh token');
  if (!claimed) {
    if (!row.revokedAt) throw new HttpError(401, 'Refresh token expired');
    const inGrace = row.rotated && Date.now() - row.revokedAt.getTime() < REUSE_GRACE_MS;
    if (!inGrace) {
      await RefreshToken.updateMany({ userId: row.userId }, { rotated: false });
      await RefreshToken.updateMany(
        { userId: row.userId, revokedAt: null },
        { revokedAt: new Date() },
      );
      throw new HttpError(401, 'Refresh token reuse detected');
    }
  }
  const user = await User.findById(row.userId).lean();
  if (!user) throw new HttpError(401, 'User not found');
  return issueSession(user);
}

export async function logout(token: string | undefined) {
  if (!token) return;
  await RefreshToken.updateOne({ tokenHash: hashToken(token), revokedAt: null }, { revokedAt: new Date() });
}

export async function getPublicUser(id: string) {
  const u = isValidObjectId(id) ? await User.findById(id).lean() : null;
  if (!u) throw new HttpError(404, 'User not found');
  return toPublic(u);
}

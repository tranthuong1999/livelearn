import { Schema, model } from 'mongoose';

const refreshTokenSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  // TTL index: Mongo tự xóa document sau khi hết hạn.
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  revokedAt: { type: Date, default: null },
  // true khi bị thu hồi do rotation (khác với logout): cho phép dùng lại trong vài giây.
  rotated: { type: Boolean, default: false },
});

export const RefreshToken = model('RefreshToken', refreshTokenSchema);

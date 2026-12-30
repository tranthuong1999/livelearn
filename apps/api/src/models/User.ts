import { Schema, model, type InferSchemaType } from 'mongoose';
import { LOCALES, ROLES } from '@livelearn/shared';

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, required: true, trim: true, maxlength: 50 },
    avatarUrl: { type: String, default: null },
    role: { type: String, enum: ROLES, default: 'student' },
    locale: { type: String, enum: LOCALES, default: 'en' },
    points: { type: Number, default: 0, index: true },
  },
  { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: import('mongoose').Types.ObjectId };
export const User = model('User', userSchema);

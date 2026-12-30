import { Router } from 'express';
import { Schema, model } from 'mongoose';
import { analyticsSchema } from '@livelearn/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { wrap } from '../../utils/http.js';

// Thay cho Adjust: tự lưu sự kiện, tự xóa sau 90 ngày.
const AnalyticsEvent = model(
  'AnalyticsEvent',
  new Schema({
    userId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    path: String,
    at: { type: Date, default: Date.now, expires: 90 * 24 * 3600 },
  }),
);

export const analyticsRouter = Router();

analyticsRouter.post(
  '/events',
  requireAuth,
  wrap(async (req, res) => {
    await AnalyticsEvent.create({ ...analyticsSchema.parse(req.body), userId: req.auth!.userId });
    res.status(204).end();
  }),
);

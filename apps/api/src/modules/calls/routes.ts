import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { startCallSchema } from '@livelearn/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { HttpError } from '../../middlewares/error.js';
import { User } from '../../models/User.js';
import { Call } from '../../models/realtime.js';
import { connUser, join } from '../../realtime/hub.js';
import { oid, wrap } from '../../utils/http.js';
import { RING_TIMEOUT_MS, callRoom, finishCall, notifyCall, toCallViews } from './service.js';

export const callsRouter = Router();
callsRouter.use(requireAuth);

const ACTIVE = ['ringing', 'connected'];

function ownConn(connId: unknown, userId: string) {
  if (typeof connId !== 'string' || connUser(connId) !== userId) {
    throw new HttpError(409, 'Realtime connection not ready', 'NO_SOCKET');
  }
  return connId;
}

callsRouter.get(
  '/',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const calls = await Call.find({ $or: [{ callerId: me }, { calleeId: me }] })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ calls: await toCallViews(calls) });
  }),
);

callsRouter.post(
  '/',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const { calleeId, connId } = startCallSchema.parse(req.body);
    ownConn(connId, me);
    if (!isValidObjectId(calleeId) || calleeId === me || !(await User.exists({ _id: calleeId }))) {
      throw new HttpError(400, 'Invalid user');
    }
    // Dọn các cuộc đổ chuông quá hạn (ví dụ server vừa khởi động lại).
    await Call.updateMany(
      { status: 'ringing', createdAt: { $lt: new Date(Date.now() - RING_TIMEOUT_MS) } },
      { status: 'missed', endedAt: new Date() },
    );
    const busy = await Call.exists({
      status: { $in: ACTIVE },
      $or: [{ callerId: { $in: [me, calleeId] } }, { calleeId: { $in: [me, calleeId] } }],
    });
    if (busy) throw new HttpError(409, 'User is busy', 'BUSY');

    const call = await Call.create({ callerId: me, calleeId });
    const id = call._id.toString();
    join(callRoom(id), connId);
    setTimeout(() => void finishCall(id, ['ringing'], 'missed').catch(console.error), RING_TIMEOUT_MS).unref();
    res.status(201).json({ call: await notifyCall(call) });
  }),
);

callsRouter.post(
  '/:id/accept',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const connId = ownConn(req.body?.connId, me);
    const id = oid(req.params.id);
    const call = await Call.findOneAndUpdate(
      { _id: id, calleeId: me, status: 'ringing' },
      { status: 'connected', connectedAt: new Date() },
      { new: true },
    );
    if (!call) throw new HttpError(409, 'Call is no longer ringing');
    join(callRoom(id), connId);
    // peerConnId chỉ gửi cho người gọi, để họ tạo offer tới đúng tab đã nhấc máy.
    res.json({ call: await notifyCall(call, connId) });
  }),
);

/** Từ chối (người nhận), huỷ (người gọi) hoặc kết thúc cuộc gọi. */
callsRouter.post(
  '/:id/end',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const id = oid(req.params.id);
    const call = await Call.findOne({ _id: id, $or: [{ callerId: me }, { calleeId: me }] });
    if (!call) throw new HttpError(404, 'Call not found');
    const ringingStatus = String(call.calleeId) === me ? 'rejected' : 'missed';
    (await finishCall(id, ['ringing'], ringingStatus)) ?? (await finishCall(id, ['connected'], 'ended'));
    res.status(204).end();
  }),
);

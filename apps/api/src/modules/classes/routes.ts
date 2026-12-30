import { Router } from 'express';
import {
  classMessageSchema,
  createClassSchema,
  moderateSchema,
  recordingSchema,
  type ClassMessageView,
} from '@livelearn/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { HttpError } from '../../middlewares/error.js';
import { ClassSession, Course, Enrollment } from '../../models/learning.js';
import { ClassMessage, ReplayProgress } from '../../models/realtime.js';
import { broadcast, connUser, leave, members, sendToConn, sendToUser } from '../../realtime/hub.js';
import { oid, wrap } from '../../utils/http.js';
import { userRefs } from '../users/ref.js';
import { classAccess, classRoom } from './service.js';

export const classesRouter = Router();
classesRouter.use(requireAuth);

async function toMessageViews(
  rows: { _id: unknown; userId: unknown; kind: string; text: string; pinned: boolean }[],
): Promise<ClassMessageView[]> {
  const ref = await userRefs(rows.map((r) => r.userId));
  return rows.map((r) => ({
    id: String(r._id),
    user: ref(r.userId),
    kind: r.kind as ClassMessageView['kind'],
    text: r.text,
    pinned: r.pinned,
  }));
}

async function teacherOnly(classId: string | undefined, userId: string) {
  const access = await classAccess(classId, userId);
  if (!access.isTeacher) throw new HttpError(403, 'Forbidden');
  return access.session;
}

classesRouter.post(
  '/',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const input = createClassSchema.parse(req.body);
    if (!(await Course.exists({ _id: oid(input.courseId), teacherId: me }))) {
      throw new HttpError(403, 'Not your course');
    }
    const session = await ClassSession.create({ ...input, teacherId: me });
    res.status(201).json({ id: session._id.toString() });
  }),
);

classesRouter.get(
  '/:id',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const { session, isTeacher, muted } = await classAccess(req.params.id, me);
    const progress = await ReplayProgress.findOne({ userId: me, classId: session._id }).lean();
    res.json({
      class: {
        id: session._id.toString(),
        courseId: String(session.courseId),
        title: session.title,
        status: session.status,
        scheduledAt: session.scheduledAt.toISOString(),
        isTeacher,
        muted,
        recordingUrl: session.recordingUrl,
        positionSec: progress?.positionSec ?? 0,
      },
    });
  }),
);

for (const [path, from, to] of [
  ['start', 'scheduled', 'live'],
  ['end', 'live', 'ended'],
] as const) {
  classesRouter.post(
    `/:id/${path}`,
    wrap(async (req, res) => {
      const session = await teacherOnly(req.params.id, req.auth!.userId);
      const r = await ClassSession.updateOne({ _id: session._id, status: from }, { status: to });
      if (!r.modifiedCount) throw new HttpError(409, `Class is not ${from}`);
      const classId = session._id.toString();
      broadcast(classRoom(classId), { type: 'class:status', classId, status: to });
      if (to === 'live') {
        const enrolled = await Enrollment.find({ courseId: session.courseId }).lean();
        enrolled.forEach((e) =>
          sendToUser(String(e.userId), { type: 'notify', kind: 'class_live', classId, title: session.title }),
        );
      }
      res.status(204).end();
    }),
  );
}

classesRouter.get(
  '/:id/messages',
  wrap(async (req, res) => {
    const { session } = await classAccess(req.params.id, req.auth!.userId);
    const rows = await ClassMessage.find({ classId: session._id, kind: { $ne: 'reaction' } })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ messages: await toMessageViews(rows.reverse()) });
  }),
);

classesRouter.post(
  '/:id/messages',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const input = classMessageSchema.parse(req.body);
    const { session, muted } = await classAccess(req.params.id, me);
    if (muted) throw new HttpError(403, 'You are muted', 'MUTED');
    if (session.status !== 'live') throw new HttpError(409, 'Class is not live');
    const row = await ClassMessage.create({ ...input, classId: session._id, userId: me });
    const [message] = await toMessageViews([row.toObject()]);
    const classId = session._id.toString();
    broadcast(classRoom(classId), { type: 'class:message', classId, message: message! });
    res.status(201).json({ message });
  }),
);

classesRouter.post(
  '/:id/messages/:messageId/pin',
  wrap(async (req, res) => {
    const session = await teacherOnly(req.params.id, req.auth!.userId);
    const row = await ClassMessage.findOne({ _id: oid(req.params.messageId), classId: session._id });
    if (!row) throw new HttpError(404, 'Message not found');
    row.pinned = !row.pinned;
    await row.save();
    const [message] = await toMessageViews([row.toObject()]);
    const classId = session._id.toString();
    broadcast(classRoom(classId), { type: 'class:message', classId, message: message! });
    res.status(204).end();
  }),
);

classesRouter.post(
  '/:id/participants/:userId',
  wrap(async (req, res) => {
    const { action } = moderateSchema.parse(req.body);
    const session = await teacherOnly(req.params.id, req.auth!.userId);
    const userId = oid(req.params.userId);
    if (userId === String(session.teacherId)) throw new HttpError(400, 'Invalid user');
    await ClassSession.updateOne(
      { _id: session._id },
      action === 'unmute'
        ? { $pull: { mutedIds: userId } }
        : { $addToSet: { [action === 'mute' ? 'mutedIds' : 'bannedIds']: userId } },
    );
    const classId = session._id.toString();
    const room = classRoom(classId);
    for (const connId of members(room).filter((c) => connUser(c) === userId)) {
      sendToConn(connId, { type: 'class:moderation', classId, action });
      if (action === 'kick') {
        leave(room, connId);
        broadcast(room, { type: 'class:peer-left', classId, connId });
      }
    }
    res.status(204).end();
  }),
);

classesRouter.put(
  '/:id/recording',
  wrap(async (req, res) => {
    const session = await teacherOnly(req.params.id, req.auth!.userId);
    session.recordingUrl = recordingSchema.parse(req.body).url;
    await session.save();
    res.status(204).end();
  }),
);

classesRouter.put(
  '/:id/progress',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const { session } = await classAccess(req.params.id, me);
    const positionSec = Math.max(0, Math.floor(Number(req.body?.positionSec) || 0));
    await ReplayProgress.updateOne(
      { userId: me, classId: session._id },
      { positionSec },
      { upsert: true },
    );
    res.status(204).end();
  }),
);

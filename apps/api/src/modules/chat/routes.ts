import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { sendMessageSchema, type ChatMessage } from '@livelearn/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { HttpError } from '../../middlewares/error.js';
import { User } from '../../models/User.js';
import { Conversation, Message } from '../../models/realtime.js';
import { sendToUser } from '../../realtime/hub.js';
import { oid, wrap } from '../../utils/http.js';
import { userRefs } from '../users/ref.js';

export const chatRouter = Router();
chatRouter.use(requireAuth);

const PAGE = 30;

const toView = (m: {
  _id: unknown;
  conversationId: unknown;
  senderId: unknown;
  clientId: string;
  text: string;
  createdAt: Date;
}): ChatMessage => ({
  id: String(m._id),
  conversationId: String(m.conversationId),
  senderId: String(m.senderId),
  clientId: m.clientId,
  text: m.text,
  createdAt: m.createdAt.toISOString(),
});

async function membership(id: string | undefined, userId: string) {
  const conv = await Conversation.findOne({ _id: oid(id), memberIds: userId });
  if (!conv) throw new HttpError(404, 'Conversation not found');
  return conv;
}

chatRouter.get(
  '/',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const list = await Conversation.find({ memberIds: me }).sort({ updatedAt: -1 }).limit(100);
    const other = (ids: unknown[]) => String(ids.find((i) => String(i) !== me));
    const ref = await userRefs(list.map((c) => other(c.memberIds)));
    res.json({
      conversations: list.map((c) => ({
        id: c._id.toString(),
        peer: ref(other(c.memberIds)),
        lastText: c.lastText,
        updatedAt: c.updatedAt.toISOString(),
        unread: c.unread?.get(me) ?? 0,
      })),
    });
  }),
);

chatRouter.post(
  '/',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const peerId = String(req.body?.userId ?? '');
    if (!isValidObjectId(peerId) || peerId === me || !(await User.exists({ _id: peerId }))) {
      throw new HttpError(400, 'Invalid user');
    }
    const key = [me, peerId].sort().join(':');
    const conv = await Conversation.findOneAndUpdate(
      { key },
      { $setOnInsert: { key, memberIds: [me, peerId] } },
      { upsert: true, new: true },
    );
    res.json({ id: conv!._id.toString() });
  }),
);

/** Phân trang theo cursor: `before` là id tin cũ nhất đang có. Trả về mới → cũ. */
chatRouter.get(
  '/:id/messages',
  wrap(async (req, res) => {
    const conv = await membership(req.params.id, req.auth!.userId);
    const before = req.query.before ? oid(String(req.query.before)) : null;
    const rows = await Message.find({ conversationId: conv._id, ...(before && { _id: { $lt: before } }) })
      .sort({ _id: -1 })
      .limit(PAGE + 1)
      .lean();
    const page = rows.slice(0, PAGE);
    res.json({
      messages: page.map(toView),
      nextCursor: rows.length > PAGE ? String(page[page.length - 1]!._id) : null,
    });
  }),
);

chatRouter.post(
  '/:id/messages',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const input = sendMessageSchema.parse(req.body);
    const conv = await membership(req.params.id, me);
    const dedupe = { conversationId: conv._id, senderId: me, clientId: input.clientId };
    let message;
    try {
      message = await Message.create({ ...dedupe, text: input.text });
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e;
      const existing = await Message.findOne(dedupe).lean();
      res.json({ message: toView(existing!) });
      return;
    }
    const peers = conv.memberIds.map(String).filter((m) => m !== me);
    await Conversation.updateOne(
      { _id: conv._id },
      {
        $set: { lastText: input.text.slice(0, 100) },
        $inc: Object.fromEntries(peers.map((p) => [`unread.${p}`, 1])),
      },
    );
    const view = toView(message.toObject());
    conv.memberIds.forEach((m) => sendToUser(String(m), { type: 'message', message: view }));
    res.status(201).json({ message: view });
  }),
);

chatRouter.post(
  '/:id/read',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const conv = await membership(req.params.id, me);
    // timestamps:false để việc đọc không đẩy cuộc trò chuyện lên đầu.
    await Conversation.updateOne({ _id: conv._id }, { $set: { [`unread.${me}`]: 0 } }, { timestamps: false });
    res.status(204).end();
  }),
);

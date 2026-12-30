import { Router, type Request } from 'express';
import type { Model } from 'mongoose';
import {
  boardSchema,
  cardPatchSchema,
  cardSchema,
  columnSchema,
  memberSchema,
  moveCardSchema,
  moveSchema,
  type BoardRole,
} from '@livelearn/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { HttpError } from '../../middlewares/error.js';
import { User } from '../../models/User.js';
import { Board, Card, Column } from '../../models/work.js';
import { sendToUser } from '../../realtime/hub.js';
import { oid, wrap } from '../../utils/http.js';
import { userRefs } from '../users/ref.js';
import { placeBefore, renumbered } from './position.js';

export const boardsRouter = Router();
boardsRouter.use(requireAuth);

const RANK: Record<BoardRole, number> = { viewer: 0, editor: 1, owner: 2 };

/** Người ngoài nhận 404 (không lộ board tồn tại); thiếu quyền nhận 403. */
async function access(req: Request, min: BoardRole = 'viewer') {
  const me = req.auth!.userId;
  const board = await Board.findOne({ _id: oid(req.params.id), 'members.userId': me });
  if (!board) throw new HttpError(404, 'Board not found');
  const role = board.members.find((m) => String(m.userId) === me)!.role as BoardRole;
  if (RANK[role] < RANK[min]) throw new HttpError(403, 'Forbidden');
  return { board, role };
}

/** Báo cho các thành viên đang mở board để họ tải lại. */
const changed = (board: { _id: unknown; members: { userId: unknown }[] }) =>
  board.members.forEach((m) => sendToUser(String(m.userId), { type: 'board', boardId: String(board._id) }));

async function position(model: Model<any>, filter: object, movingId: string, beforeId: string | null) {
  const rows = await model.find({ ...filter, _id: { $ne: movingId } }).sort({ position: 1 }).lean();
  const list = rows.map((r: any) => ({ id: String(r._id), position: r.position as number }));
  let placed = placeBefore(list, beforeId);
  if (placed.renumber) {
    await Promise.all(list.map((x, i) => model.updateOne({ _id: x.id }, { position: renumbered(i) })));
    placed = placeBefore(list.map((x, i) => ({ ...x, position: renumbered(i) })), beforeId);
  }
  return placed.position;
}

boardsRouter.get(
  '/',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const boards = await Board.find({ 'members.userId': me }).sort({ updatedAt: -1 }).lean();
    res.json({
      boards: boards.map((b) => ({
        id: b._id.toString(),
        title: b.title,
        role: b.members.find((m) => String(m.userId) === me)!.role,
      })),
    });
  }),
);

boardsRouter.post(
  '/',
  wrap(async (req, res) => {
    const { title } = boardSchema.parse(req.body);
    const board = await Board.create({ title, members: [{ userId: req.auth!.userId, role: 'owner' }] });
    await Column.insertMany(
      ['To do', 'Doing', 'Done'].map((t, i) => ({ boardId: board._id, title: t, position: renumbered(i) })),
    );
    res.status(201).json({ id: board._id.toString() });
  }),
);

boardsRouter.get(
  '/:id',
  wrap(async (req, res) => {
    const { board, role } = await access(req);
    const [columns, cards, ref] = await Promise.all([
      Column.find({ boardId: board._id }).sort({ position: 1 }).lean(),
      Card.find({ boardId: board._id }).sort({ position: 1 }).lean(),
      userRefs(board.members.map((m) => m.userId)),
    ]);
    res.json({
      board: {
        id: board._id.toString(),
        title: board.title,
        role,
        columns: columns.map((c) => ({ id: c._id.toString(), title: c.title })),
        cards: cards.map((c) => ({
          id: c._id.toString(),
          columnId: String(c.columnId),
          title: c.title,
          description: c.description,
          assigneeId: c.assigneeId ? String(c.assigneeId) : null,
        })),
        members: board.members.map((m) => ({ ...ref(m.userId), role: m.role })),
      },
    });
  }),
);

boardsRouter.delete(
  '/:id',
  wrap(async (req, res) => {
    const { board } = await access(req, 'owner');
    await Promise.all([Card.deleteMany({ boardId: board._id }), Column.deleteMany({ boardId: board._id })]);
    await board.deleteOne();
    changed(board);
    res.status(204).end();
  }),
);

boardsRouter.post(
  '/:id/members',
  wrap(async (req, res) => {
    const { board } = await access(req, 'owner');
    const { userId, role } = memberSchema.parse(req.body);
    if (!(await User.exists({ _id: userId }))) throw new HttpError(400, 'Invalid user');
    const existing = board.members.find((m) => String(m.userId) === userId);
    if (existing?.role === 'owner') throw new HttpError(400, 'Cannot change the owner');
    if (existing) existing.role = role;
    else board.members.push({ userId, role } as never);
    await board.save();
    changed(board);
    res.status(204).end();
  }),
);

boardsRouter.delete(
  '/:id/members/:userId',
  wrap(async (req, res) => {
    const { board } = await access(req, 'owner');
    const userId = oid(req.params.userId);
    const member = board.members.find((m) => String(m.userId) === userId);
    if (!member || member.role === 'owner') throw new HttpError(400, 'Cannot remove this member');
    changed(board);
    board.members.pull({ userId });
    await board.save();
    await Card.updateMany({ boardId: board._id, assigneeId: userId }, { assigneeId: null });
    res.status(204).end();
  }),
);

boardsRouter.post(
  '/:id/columns',
  wrap(async (req, res) => {
    const { board } = await access(req, 'editor');
    const { title } = columnSchema.parse(req.body);
    const last = await Column.findOne({ boardId: board._id }).sort({ position: -1 }).lean();
    await Column.create({ boardId: board._id, title, position: (last?.position ?? 0) + renumbered(0) });
    changed(board);
    res.status(201).end();
  }),
);

boardsRouter.post(
  '/:id/columns/:columnId/move',
  wrap(async (req, res) => {
    const { board } = await access(req, 'editor');
    const { beforeId } = moveSchema.parse(req.body);
    const columnId = oid(req.params.columnId);
    const pos = await position(Column, { boardId: board._id }, columnId, beforeId);
    await Column.updateOne({ _id: columnId, boardId: board._id }, { position: pos });
    changed(board);
    res.status(204).end();
  }),
);

boardsRouter.delete(
  '/:id/columns/:columnId',
  wrap(async (req, res) => {
    const { board } = await access(req, 'editor');
    const columnId = oid(req.params.columnId);
    const r = await Column.deleteOne({ _id: columnId, boardId: board._id });
    if (r.deletedCount) await Card.deleteMany({ columnId, boardId: board._id });
    changed(board);
    res.status(204).end();
  }),
);

boardsRouter.post(
  '/:id/cards',
  wrap(async (req, res) => {
    const { board } = await access(req, 'editor');
    const { columnId, title } = cardSchema.parse(req.body);
    if (!(await Column.exists({ _id: columnId, boardId: board._id }))) {
      throw new HttpError(404, 'Column not found');
    }
    const last = await Card.findOne({ columnId }).sort({ position: -1 }).lean();
    await Card.create({ boardId: board._id, columnId, title, position: (last?.position ?? 0) + renumbered(0) });
    changed(board);
    res.status(201).end();
  }),
);

boardsRouter.patch(
  '/:id/cards/:cardId',
  wrap(async (req, res) => {
    const { board } = await access(req, 'editor');
    const patch = cardPatchSchema.parse(req.body);
    if (patch.assigneeId && !board.members.some((m) => String(m.userId) === patch.assigneeId)) {
      throw new HttpError(400, 'Assignee is not a member');
    }
    const r = await Card.updateOne({ _id: oid(req.params.cardId), boardId: board._id }, patch);
    if (!r.matchedCount) throw new HttpError(404, 'Card not found');
    changed(board);
    res.status(204).end();
  }),
);

boardsRouter.post(
  '/:id/cards/:cardId/move',
  wrap(async (req, res) => {
    const { board } = await access(req, 'editor');
    const { columnId, beforeId } = moveCardSchema.parse(req.body);
    const cardId = oid(req.params.cardId);
    if (!(await Column.exists({ _id: columnId, boardId: board._id }))) {
      throw new HttpError(404, 'Column not found');
    }
    const pos = await position(Card, { boardId: board._id, columnId }, cardId, beforeId);
    const r = await Card.updateOne({ _id: cardId, boardId: board._id }, { columnId, position: pos });
    if (!r.matchedCount) throw new HttpError(404, 'Card not found');
    changed(board);
    res.status(204).end();
  }),
);

boardsRouter.delete(
  '/:id/cards/:cardId',
  wrap(async (req, res) => {
    const { board } = await access(req, 'editor');
    await Card.deleteOne({ _id: oid(req.params.cardId), boardId: board._id });
    changed(board);
    res.status(204).end();
  }),
);

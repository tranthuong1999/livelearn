import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { SKILLS, bulkTagSchema, tagSchema } from '@livelearn/shared';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import { HttpError } from '../../middlewares/error.js';
import { Course, Lesson } from '../../models/learning.js';
import { Tag } from '../../models/work.js';
import { oid, wrap } from '../../utils/http.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('admin'));

const PAGE_SIZE = 20;

const slugOf = (category: string, name: string) =>
  `${category}:${name.normalize('NFKC').toLowerCase().replace(/\s+/g, '-')}`;

async function duplicate<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw new HttpError(409, 'Tag already exists', 'TAG_EXISTS');
    throw e;
  }
}

adminRouter.get(
  '/tags',
  wrap(async (_req, res) => {
    const tags = await Tag.find().sort({ category: 1, name: 1 }).lean();
    res.json({ tags: tags.map((t) => ({ id: t._id.toString(), name: t.name, category: t.category })) });
  }),
);

adminRouter.post(
  '/tags',
  wrap(async (req, res) => {
    const input = tagSchema.parse(req.body);
    const tag = await duplicate(Tag.create({ ...input, slug: slugOf(input.category, input.name) }));
    res.status(201).json({ id: tag._id.toString() });
  }),
);

adminRouter.patch(
  '/tags/:id',
  wrap(async (req, res) => {
    const input = tagSchema.parse(req.body);
    const r = await duplicate(
      Tag.updateOne({ _id: oid(req.params.id) }, { ...input, slug: slugOf(input.category, input.name) }),
    );
    if (!r.matchedCount) throw new HttpError(404, 'Tag not found');
    res.status(204).end();
  }),
);

adminRouter.delete(
  '/tags/:id',
  wrap(async (req, res) => {
    const tagId = oid(req.params.id);
    await Lesson.updateMany({ tagIds: tagId }, { $pull: { tagIds: tagId } });
    await Tag.deleteOne({ _id: tagId });
    res.status(204).end();
  }),
);

/**
 * Lọc nhiều điều kiện: trong cùng một nhóm tag là OR, giữa các nhóm là AND
 * (ví dụ: (grammar hoặc reading) và beginner).
 */
adminRouter.get(
  '/lessons',
  wrap(async (req, res) => {
    const tagIds = String(req.query.tags ?? '').split(',').filter((t) => isValidObjectId(t));
    const q = String(req.query.q ?? '').trim().slice(0, 80);
    const skill = SKILLS.find((s) => s === req.query.skill);
    const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);

    const selected = await Tag.find({ _id: { $in: tagIds } }).lean();
    const groups = new Map<string, unknown[]>();
    for (const t of selected) groups.set(t.category, [...(groups.get(t.category) ?? []), t._id]);
    const filter: Record<string, unknown> = {};
    if (groups.size) filter.$and = [...groups.values()].map((ids) => ({ tagIds: { $in: ids } }));
    if (skill) filter.skill = skill;
    if (q) filter.title = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };

    const [rows, total] = await Promise.all([
      Lesson.find(filter)
        .sort({ courseId: 1, order: 1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      Lesson.countDocuments(filter),
    ]);
    const courses = await Course.find({ _id: { $in: rows.map((r) => r.courseId) } }, { title: 1 }).lean();
    res.json({
      lessons: rows.map((l) => ({
        id: l._id.toString(),
        title: l.title,
        courseTitle: courses.find((c) => c._id.equals(l.courseId))?.title ?? '',
        skill: l.skill,
        tagIds: (l.tagIds ?? []).map(String),
      })),
      total,
      pageSize: PAGE_SIZE,
    });
  }),
);

adminRouter.post(
  '/lessons/tags',
  wrap(async (req, res) => {
    const { lessonIds, add, remove } = bulkTagSchema.parse(req.body);
    if ((await Tag.countDocuments({ _id: { $in: add } })) !== new Set(add).size) {
      throw new HttpError(400, 'Unknown tag');
    }
    const filter = { _id: { $in: lessonIds } };
    if (add.length) await Lesson.updateMany(filter, { $addToSet: { tagIds: { $each: add } } });
    if (remove.length) await Lesson.updateMany(filter, { $pull: { tagIds: { $in: remove } } });
    res.status(204).end();
  }),
);

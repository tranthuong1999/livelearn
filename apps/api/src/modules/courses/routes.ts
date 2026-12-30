import { Router } from 'express';
import type { Types } from 'mongoose';
import { createCourseSchema, type CourseSummary } from '@livelearn/shared';
import { requireAuth, requireRole } from '../../middlewares/auth.js';
import { HttpError } from '../../middlewares/error.js';
import { User } from '../../models/User.js';
import { ClassSession, Course, Enrollment, Lesson, LessonProgress } from '../../models/learning.js';
import { oid, wrap } from '../../utils/http.js';

export const coursesRouter = Router();
coursesRouter.use(requireAuth);

export const POINTS_PER_LESSON = 10;

async function summaries(
  userId: string,
  courses: { _id: Types.ObjectId; title: string; description: string; level: string }[],
): Promise<CourseSummary[]> {
  const ids = courses.map((c) => c._id);
  const [lessons, enrollments, progress] = await Promise.all([
    Lesson.find({ courseId: { $in: ids } }, { courseId: 1 }).lean(),
    Enrollment.find({ userId, courseId: { $in: ids } }).lean(),
    LessonProgress.find({ userId, courseId: { $in: ids } }, { courseId: 1 }).lean(),
  ]);
  const count = (rows: { courseId: Types.ObjectId }[], id: Types.ObjectId) =>
    rows.filter((r) => r.courseId.equals(id)).length;
  return courses.map((c) => {
    const lessonCount = count(lessons, c._id);
    return {
      id: c._id.toString(),
      title: c.title,
      description: c.description,
      level: c.level as CourseSummary['level'],
      lessonCount,
      enrolled: enrollments.some((e) => e.courseId.equals(c._id)),
      progressPct: lessonCount ? Math.round((count(progress, c._id) / lessonCount) * 100) : 0,
    };
  });
}

coursesRouter.get(
  '/',
  wrap(async (req, res) => {
    const courses = await Course.find().sort({ createdAt: -1 }).lean();
    res.json({ courses: await summaries(req.auth!.userId, courses) });
  }),
);

coursesRouter.get(
  '/mine',
  wrap(async (req, res) => {
    const userId = req.auth!.userId;
    const enrolled = await Enrollment.find({ userId }).lean();
    const courses = await Course.find({ _id: { $in: enrolled.map((e) => e.courseId) } }).lean();
    res.json({ courses: await summaries(userId, courses) });
  }),
);

/** Khóa do mình dạy. */
coursesRouter.get(
  '/teaching',
  wrap(async (req, res) => {
    const userId = req.auth!.userId;
    const courses = await Course.find({ teacherId: userId }).sort({ createdAt: -1 }).lean();
    res.json({ courses: await summaries(userId, courses) });
  }),
);

/** Lịch lớp sắp tới của các khóa đã đăng ký (giáo viên thấy thêm lớp mình dạy). */
coursesRouter.get(
  '/schedule',
  wrap(async (req, res) => {
    const userId = req.auth!.userId;
    const enrolled = await Enrollment.find({ userId }).lean();
    const classes = await ClassSession.find({
      $or: [{ courseId: { $in: enrolled.map((e) => e.courseId) } }, { teacherId: userId }],
      scheduledAt: { $gte: new Date(Date.now() - 14 * 24 * 3600_000) },
    })
      .sort({ scheduledAt: 1 })
      .limit(100)
      .lean();
    const courses = await Course.find({ _id: { $in: classes.map((c) => c.courseId) } }).lean();
    res.json({
      classes: classes.map((c) => ({
        id: c._id.toString(),
        courseId: c.courseId.toString(),
        courseTitle: courses.find((x) => x._id.equals(c.courseId))?.title ?? '',
        title: c.title,
        scheduledAt: c.scheduledAt.toISOString(),
        durationMin: c.durationMin,
        status: c.status,
        hasRecording: !!c.recordingUrl,
      })),
    });
  }),
);

coursesRouter.get(
  '/:id',
  wrap(async (req, res) => {
    const userId = req.auth!.userId;
    const course = await Course.findById(oid(req.params.id)).lean();
    if (!course) throw new HttpError(404, 'Course not found');
    const [summary] = await summaries(userId, [course]);
    const [lessons, done] = await Promise.all([
      Lesson.find({ courseId: course._id }).sort({ order: 1 }).lean(),
      LessonProgress.find({ userId, courseId: course._id }).lean(),
    ]);
    res.json({
      course: {
        ...summary,
        isOwner: String(course.teacherId) === userId,
        lessons: lessons.map((l) => ({
          id: l._id.toString(),
          title: l.title,
          type: l.type,
          skill: l.skill,
          // Nội dung chỉ mở sau khi đăng ký.
          content: summary!.enrolled ? l.content : '',
          completed: done.some((d) => d.lessonId.equals(l._id)),
        })),
      },
    });
  }),
);

coursesRouter.post(
  '/',
  requireRole('teacher', 'admin'),
  wrap(async (req, res) => {
    const input = createCourseSchema.parse(req.body);
    const teacherId = req.auth!.userId;
    const first = input.firstClass;
    const when = first?.scheduledAt ? new Date(first.scheduledAt) : null;
    if (when && Number.isNaN(when.getTime())) throw new HttpError(400, 'Invalid class date');

    const course = await Course.create({
      teacherId,
      title: input.title,
      description: input.description,
      level: input.level,
    });
    await Lesson.insertMany(input.lessons.map((l, order) => ({ ...l, order, courseId: course._id })));
    if (first && when) {
      await ClassSession.create({
        courseId: course._id,
        teacherId,
        title: first.title || input.title,
        scheduledAt: when,
        durationMin: first.durationMin,
      });
    }
    res.status(201).json({ id: course._id.toString() });
  }),
);

coursesRouter.post(
  '/:id/enroll',
  wrap(async (req, res) => {
    const courseId = oid(req.params.id);
    if (!(await Course.exists({ _id: courseId }))) throw new HttpError(404, 'Course not found');
    await Enrollment.updateOne(
      { userId: req.auth!.userId, courseId },
      { $setOnInsert: { userId: req.auth!.userId, courseId } },
      { upsert: true },
    );
    res.status(204).end();
  }),
);

coursesRouter.post(
  '/:id/lessons/:lessonId/complete',
  wrap(async (req, res) => {
    const userId = req.auth!.userId;
    const courseId = oid(req.params.id);
    const lessonId = oid(req.params.lessonId);
    if (!(await Lesson.exists({ _id: lessonId, courseId }))) throw new HttpError(404, 'Lesson not found');
    if (!(await Enrollment.exists({ userId, courseId }))) throw new HttpError(403, 'Not enrolled');
    const r = await LessonProgress.updateOne(
      { userId, lessonId },
      { $setOnInsert: { userId, lessonId, courseId } },
      { upsert: true },
    );
    // Chỉ cộng điểm ở lần hoàn thành đầu tiên.
    if (r.upsertedCount) await User.updateOne({ _id: userId }, { $inc: { points: POINTS_PER_LESSON } });
    res.status(204).end();
  }),
);

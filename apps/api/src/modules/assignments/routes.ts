import { Router } from 'express';
import { assignmentSchema, gradeSchema, submissionSchema } from '@livelearn/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { HttpError } from '../../middlewares/error.js';
import { Course, Enrollment } from '../../models/learning.js';
import { Assignment, Submission } from '../../models/work.js';
import { oid, wrap } from '../../utils/http.js';
import { userRefs } from '../users/ref.js';

export const assignmentsRouter = Router();
assignmentsRouter.use(requireAuth);

async function assignmentFor(id: string | undefined) {
  const assignment = await Assignment.findById(oid(id));
  if (!assignment) throw new HttpError(404, 'Assignment not found');
  const course = await Course.findById(assignment.courseId).lean();
  if (!course) throw new HttpError(404, 'Course not found');
  return { assignment, teacherId: String(course.teacherId) };
}

const own = (s: { _id: unknown; content: string; score?: number | null; feedback: string; submittedAt: Date }) => ({
  id: String(s._id),
  content: s.content,
  score: s.score ?? null,
  feedback: s.feedback,
  submittedAt: s.submittedAt.toISOString(),
});

/** Bài của khóa mình dạy (kèm số bài cần chấm) và khóa mình học (kèm bài đã nộp). */
assignmentsRouter.get(
  '/',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const [teaching, enrolled] = await Promise.all([
      Course.find({ teacherId: me }, { _id: 1 }).lean(),
      Enrollment.find({ userId: me }, { courseId: 1 }).lean(),
    ]);
    const courseIds = [...teaching.map((c) => c._id), ...enrolled.map((e) => e.courseId)];
    const assignments = await Assignment.find({ courseId: { $in: courseIds } }).sort({ createdAt: -1 }).lean();
    const [courses, submissions] = await Promise.all([
      Course.find({ _id: { $in: courseIds } }).lean(),
      Submission.find({ assignmentId: { $in: assignments.map((a) => a._id) } }).lean(),
    ]);
    res.json({
      assignments: assignments.map((a) => {
        const course = courses.find((c) => c._id.equals(a.courseId));
        const isTeacher = String(course?.teacherId) === me;
        const all = submissions.filter((s) => s.assignmentId.equals(a._id));
        const mine = all.find((s) => String(s.studentId) === me);
        return {
          id: a._id.toString(),
          courseId: String(a.courseId),
          courseTitle: course?.title ?? '',
          title: a.title,
          description: a.description,
          dueAt: a.dueAt?.toISOString() ?? null,
          maxScore: a.maxScore,
          isTeacher,
          mine: !isTeacher && mine ? own(mine) : null,
          submissionCount: isTeacher ? all.length : 0,
          ungradedCount: isTeacher ? all.filter((s) => s.score == null).length : 0,
        };
      }),
    });
  }),
);

assignmentsRouter.post(
  '/',
  wrap(async (req, res) => {
    const input = assignmentSchema.parse(req.body);
    if (!(await Course.exists({ _id: input.courseId, teacherId: req.auth!.userId }))) {
      throw new HttpError(403, 'Not your course');
    }
    const a = await Assignment.create(input);
    res.status(201).json({ id: a._id.toString() });
  }),
);

/** Nộp hoặc nộp lại, cho đến khi được chấm. */
assignmentsRouter.put(
  '/:id/submission',
  wrap(async (req, res) => {
    const me = req.auth!.userId;
    const { content } = submissionSchema.parse(req.body);
    const { assignment } = await assignmentFor(req.params.id);
    if (!(await Enrollment.exists({ userId: me, courseId: assignment.courseId }))) {
      throw new HttpError(403, 'Not enrolled');
    }
    if (assignment.dueAt && assignment.dueAt.getTime() < Date.now()) {
      throw new HttpError(409, 'Past due date', 'PAST_DUE');
    }
    try {
      // Điều kiện score null: bài đã chấm sẽ không khớp, upsert đụng unique index.
      await Submission.updateOne(
        { assignmentId: assignment._id, studentId: me, score: null },
        { content, submittedAt: new Date() },
        { upsert: true },
      );
    } catch (e) {
      if ((e as { code?: number }).code === 11000) throw new HttpError(409, 'Already graded', 'GRADED');
      throw e;
    }
    res.status(204).end();
  }),
);

assignmentsRouter.get(
  '/:id/submissions',
  wrap(async (req, res) => {
    const { assignment, teacherId } = await assignmentFor(req.params.id);
    if (teacherId !== req.auth!.userId) throw new HttpError(403, 'Forbidden');
    const rows = await Submission.find({ assignmentId: assignment._id }).sort({ submittedAt: 1 }).lean();
    const ref = await userRefs(rows.map((r) => r.studentId));
    res.json({ submissions: rows.map((r) => ({ ...own(r), student: ref(r.studentId) })) });
  }),
);

assignmentsRouter.put(
  '/:id/submissions/:submissionId/grade',
  wrap(async (req, res) => {
    const input = gradeSchema.parse(req.body);
    const { assignment, teacherId } = await assignmentFor(req.params.id);
    if (teacherId !== req.auth!.userId) throw new HttpError(403, 'Forbidden');
    if (input.score > assignment.maxScore) throw new HttpError(400, 'Score is above the maximum');
    const r = await Submission.updateOne(
      { _id: oid(req.params.submissionId), assignmentId: assignment._id },
      input,
    );
    if (!r.matchedCount) throw new HttpError(404, 'Submission not found');
    res.status(204).end();
  }),
);

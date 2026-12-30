import { Router } from 'express';
import { saveAnswerSchema, type Skill, type TestResult } from '@livelearn/shared';
import { requireAuth } from '../../middlewares/auth.js';
import { HttpError } from '../../middlewares/error.js';
import { User } from '../../models/User.js';
import { Lesson, LessonProgress } from '../../models/learning.js';
import { PlacementTest, TestAttempt } from '../../models/placement.js';
import { oid, wrap } from '../../utils/http.js';
import { buildPathOrder, grade } from './grade.js';

export const testsRouter = Router();
testsRouter.use(requireAuth);

const SAVE_GRACE_MS = 5_000;

async function findTest() {
  const test = await PlacementTest.findOne({ slug: 'english-placement' }).lean();
  if (!test) throw new HttpError(404, 'No placement test. Run: npm run db:seed', 'NO_TEST');
  return test;
}

async function ownAttempt(id: string | undefined, userId: string) {
  const attempt = await TestAttempt.findOne({ _id: oid(id), userId });
  if (!attempt) throw new HttpError(404, 'Attempt not found');
  return attempt;
}

/** Bắt đầu hoặc tiếp tục bài đang làm dở. Không bao giờ trả đáp án. */
testsRouter.post(
  '/attempts',
  wrap(async (req, res) => {
    const userId = req.auth!.userId;
    const test = await findTest();
    const filter = { userId, testId: test._id, status: 'in_progress' as const };
    let attempt = await TestAttempt.findOne(filter);
    if (!attempt) {
      try {
        attempt = await TestAttempt.create({
          ...filter,
          expiresAt: new Date(Date.now() + test.durationSec * 1000),
        });
      } catch (e) {
        if ((e as { code?: number }).code !== 11000) throw e;
        attempt = await TestAttempt.findOne(filter);
      }
    }
    res.json({
      attemptId: attempt!._id.toString(),
      title: test.title,
      expiresAt: attempt!.expiresAt.toISOString(),
      answers: Object.fromEntries((attempt!.answers ?? new Map()) as unknown as Map<string, string>),
      questions: test.questions.map((q) => ({
        id: String(q._id),
        type: q.type,
        skill: q.skill,
        prompt: q.prompt,
        options: q.options,
        speechText: q.speechText,
      })),
    });
  }),
);

testsRouter.put(
  '/attempts/:id/answers',
  wrap(async (req, res) => {
    const { questionId, answer } = saveAnswerSchema.parse(req.body);
    const attempt = await ownAttempt(req.params.id, req.auth!.userId);
    if (attempt.status !== 'in_progress') throw new HttpError(409, 'Already submitted');
    if (Date.now() > attempt.expiresAt.getTime() + SAVE_GRACE_MS) {
      throw new HttpError(409, 'Time is up', 'TIME_UP');
    }
    const test = await findTest();
    if (!test.questions.some((q) => String(q._id) === questionId)) {
      throw new HttpError(400, 'Unknown question');
    }
    await TestAttempt.updateOne({ _id: attempt._id }, { $set: { [`answers.${questionId}`]: answer } });
    res.status(204).end();
  }),
);

testsRouter.post(
  '/attempts/:id/submit',
  wrap(async (req, res) => {
    const userId = req.auth!.userId;
    const attempt = await ownAttempt(req.params.id, userId);
    if (attempt.status === 'in_progress') {
      const test = await findTest();
      const result = grade(
        test.questions.map((q) => ({
          id: String(q._id),
          skill: q.skill as Skill,
          answer: q.answer,
          points: q.points,
        })),
        Object.fromEntries((attempt!.answers ?? new Map()) as unknown as Map<string, string>),
      );
      const lessons = await Lesson.find({}, { skill: 1 }).lean();
      const path = buildPathOrder(result.scoreBySkill, lessons.map((l) => ({ id: l._id, skill: l.skill as Skill })));
      // Chỉ lần nộp đầu tiên được cộng điểm, tránh làm lại để cày hạng.
      const retake = await TestAttempt.exists({ userId, testId: test._id, status: 'submitted' });
      // Điều kiện status để hai request submit đồng thời chỉ cộng điểm một lần.
      const r = await TestAttempt.updateOne(
        { _id: attempt._id, status: 'in_progress' },
        { ...result, pathLessonIds: path, status: 'submitted', submittedAt: new Date() },
      );
      if (r.modifiedCount && !retake) await User.updateOne({ _id: userId }, { $inc: { points: result.totalScore } });
    }
    res.status(204).end();
  }),
);

testsRouter.get(
  '/result',
  wrap(async (req, res) => {
    const userId = req.auth!.userId;
    const attempt = await TestAttempt.findOne({ userId, status: 'submitted' }).sort({ submittedAt: -1 }).lean();
    if (!attempt) {
      res.json({ result: null });
      return;
    }
    const [lessons, done] = await Promise.all([
      Lesson.find({ _id: { $in: attempt.pathLessonIds } }).lean(),
      LessonProgress.find({ userId }).lean(),
    ]);
    const result: TestResult = {
      totalScore: attempt.totalScore ?? 0,
      maxScore: attempt.maxScore ?? 0,
      scoreBySkill: attempt.scoreBySkill as unknown as TestResult['scoreBySkill'],
      path: attempt.pathLessonIds.flatMap((id) => {
        const l = lessons.find((x) => x._id.equals(id));
        return l
          ? [{
              lessonId: l._id.toString(),
              courseId: l.courseId.toString(),
              title: l.title,
              skill: l.skill as Skill,
              completed: done.some((d) => d.lessonId.equals(l._id)),
            }]
          : [];
      }),
    };
    res.json({ result });
  }),
);

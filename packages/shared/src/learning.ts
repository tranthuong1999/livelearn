import { z } from 'zod';

export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export const SKILLS = ['grammar', 'vocabulary', 'listening', 'reading'] as const;
export const LESSON_TYPES = ['video', 'reading', 'quiz'] as const;
export type Level = (typeof LEVELS)[number];
export type Skill = (typeof SKILLS)[number];
export type LessonType = (typeof LESSON_TYPES)[number];

export const courseInfoSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(1000),
  level: z.enum(LEVELS),
});
export const lessonInputSchema = z.object({
  title: z.string().trim().min(2).max(120),
  type: z.enum(LESSON_TYPES),
  skill: z.enum(SKILLS),
  content: z.string().trim().max(5000).default(''),
});
export const firstClassSchema = z.object({
  title: z.string().trim().max(120).default(''),
  scheduledAt: z.string().default(''),
  durationMin: z.coerce.number().int().min(15).max(240).default(60),
});
export const createCourseSchema = courseInfoSchema.extend({
  lessons: z.array(lessonInputSchema).min(1).max(50),
  firstClass: firstClassSchema.optional(),
});
export type CreateCourseInput = z.infer<typeof createCourseSchema>;

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(50),
  locale: z.enum(['en', 'ja']),
});
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(72),
});
export const saveAnswerSchema = z.object({
  questionId: z.string().min(1),
  answer: z.string().max(200),
});

export interface CourseSummary {
  id: string;
  title: string;
  description: string;
  level: Level;
  lessonCount: number;
  enrolled: boolean;
  progressPct: number;
}
export interface LessonView {
  id: string;
  title: string;
  type: LessonType;
  skill: Skill;
  content: string;
  completed: boolean;
}
export interface CourseDetail extends CourseSummary {
  lessons: LessonView[];
  isOwner: boolean;
}
export interface ClassView {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  scheduledAt: string;
  durationMin: number;
  status: 'scheduled' | 'live' | 'ended';
  hasRecording: boolean;
}
export interface QuestionView {
  id: string;
  type: 'mcq' | 'fill_blank' | 'listening';
  skill: Skill;
  prompt: string;
  options: string[];
  speechText: string | null;
}
export interface AttemptView {
  attemptId: string;
  title: string;
  expiresAt: string;
  questions: QuestionView[];
  answers: Record<string, string>;
}
export interface TestResult {
  totalScore: number;
  maxScore: number;
  scoreBySkill: { skill: Skill; score: number; max: number; pct: number }[];
  path: { lessonId: string; courseId: string; title: string; skill: Skill; completed: boolean }[];
}
export interface RankingEntry {
  id: string;
  displayName: string;
  points: number;
}

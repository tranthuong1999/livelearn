import { z } from 'zod';

export const TAG_CATEGORIES = ['skill', 'topic', 'difficulty'] as const;
export type TagCategory = (typeof TAG_CATEGORIES)[number];
export const BOARD_ROLES = ['owner', 'editor', 'viewer'] as const;
export type BoardRole = (typeof BOARD_ROLES)[number];

const id = z.string().regex(/^[a-f0-9]{24}$/);

export const tagSchema = z.object({
  name: z.string().trim().min(1).max(40),
  category: z.enum(TAG_CATEGORIES),
});
export const bulkTagSchema = z.object({
  lessonIds: z.array(id).min(1).max(200),
  add: z.array(id).max(50).default([]),
  remove: z.array(id).max(50).default([]),
});

export const assignmentSchema = z.object({
  courseId: id,
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).default(''),
  dueAt: z.string().datetime().optional(),
  maxScore: z.number().int().min(1).max(1000).default(100),
});
export const submissionSchema = z.object({ content: z.string().trim().min(1).max(5000) });
export const gradeSchema = z.object({
  score: z.number().int().min(0),
  feedback: z.string().trim().max(2000).default(''),
});

export const boardSchema = z.object({ title: z.string().trim().min(1).max(100) });
export const memberSchema = z.object({ userId: id, role: z.enum(['editor', 'viewer']) });
export const columnSchema = z.object({ title: z.string().trim().min(1).max(60) });
export const moveSchema = z.object({ beforeId: id.nullable() });
export const cardSchema = z.object({ columnId: id, title: z.string().trim().min(1).max(200) });
export const cardPatchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  assigneeId: id.nullable().optional(),
});
export const moveCardSchema = z.object({ columnId: id, beforeId: id.nullable() });

export interface TagView {
  id: string;
  name: string;
  category: TagCategory;
}
export interface AdminLesson {
  id: string;
  title: string;
  courseTitle: string;
  skill: string;
  tagIds: string[];
}
export interface SubmissionView {
  id: string;
  student: { id: string; displayName: string };
  content: string;
  score: number | null;
  feedback: string;
  submittedAt: string;
}
export interface AssignmentView {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  description: string;
  dueAt: string | null;
  maxScore: number;
  isTeacher: boolean;
  /** Học viên: bài của mình. Giáo viên: null. */
  mine: Omit<SubmissionView, 'student'> | null;
  submissionCount: number;
  ungradedCount: number;
}
export interface CardView {
  id: string;
  columnId: string;
  title: string;
  description: string;
  assigneeId: string | null;
}
export interface ColumnView {
  id: string;
  title: string;
}
export interface BoardSummary {
  id: string;
  title: string;
  role: BoardRole;
}
export interface BoardView extends BoardSummary {
  columns: ColumnView[];
  cards: CardView[];
  members: { id: string; displayName: string; role: BoardRole }[];
}

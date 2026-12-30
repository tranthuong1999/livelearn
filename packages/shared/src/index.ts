import { z } from 'zod';

export const ROLES = ['admin', 'teacher', 'student'] as const;
export type Role = (typeof ROLES)[number];

export const LOCALES = ['en', 'ja'] as const;
export type Locale = (typeof LOCALES)[number];

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(72),
  displayName: z.string().trim().min(1).max(50),
  // Đăng ký công khai chỉ cho student/teacher; admin do hệ thống tạo.
  role: z.enum(['student', 'teacher']).default('student'),
  inviteCode: z.string().max(100).optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: Role;
  locale: Locale;
  points: number;
}

export interface AccessTokenPayload {
  sub: string;
  role: Role;
}

export * from './learning';
export * from './realtime';
export * from './admin';

export const ANALYTICS_EVENTS = [
  'page_view',
  'sign_up',
  'login',
  'enroll',
  'lesson_complete',
  'test_submit',
  'call_start',
  'class_join',
  'pwa_install',
] as const;
export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];
export const analyticsSchema = z.object({
  name: z.enum(ANALYTICS_EVENTS),
  path: z.string().max(200),
});

export const ACCESS_COOKIE = 'll_access';
export const REFRESH_COOKIE = 'll_refresh';
/** Chỉ đánh dấu "còn phiên" (không chứa token) để middleware Next biết mà thử refresh. */
export const SESSION_COOKIE = 'll_session';

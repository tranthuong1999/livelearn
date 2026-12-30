'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ClassView, CourseDetail, CourseSummary, RankingEntry } from '@livelearn/shared';
import { track } from '@/lib/analytics';
import { http } from '@/lib/http';

export const courseKeys = {
  all: ['courses'] as const,
  list: () => [...courseKeys.all, 'list'] as const,
  mine: () => [...courseKeys.all, 'mine'] as const,
  detail: (id: string) => [...courseKeys.all, 'detail', id] as const,
  schedule: () => [...courseKeys.all, 'schedule'] as const,
};

export const useCourses = () =>
  useQuery({ queryKey: courseKeys.list(), queryFn: () => http<{ courses: CourseSummary[] }>('/courses') });
export const useMyCourses = () =>
  useQuery({ queryKey: courseKeys.mine(), queryFn: () => http<{ courses: CourseSummary[] }>('/courses/mine') });
export const useCourse = (id: string) =>
  useQuery({ queryKey: courseKeys.detail(id), queryFn: () => http<{ course: CourseDetail }>(`/courses/${id}`) });
export const useSchedule = () =>
  useQuery({ queryKey: courseKeys.schedule(), queryFn: () => http<{ classes: ClassView[] }>('/courses/schedule') });
export const useRanking = () =>
  useQuery({ queryKey: ['ranking'], queryFn: () => http<{ ranking: RankingEntry[] }>('/users/ranking') });

export function useCourseAction(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (action: { enroll: true } | { lessonId: string }) =>
      http<void>(
        'enroll' in action
          ? `/courses/${courseId}/enroll`
          : `/courses/${courseId}/lessons/${action.lessonId}/complete`,
        { method: 'POST' },
      ),
    onSuccess: (_, action) => {
      track('enroll' in action ? 'enroll' : 'lesson_complete');
      return Promise.all(
        [courseKeys.all, ['auth', 'me'], ['ranking'], ['test-result']].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

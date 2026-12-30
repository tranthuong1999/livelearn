'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type { CourseSummary } from '@livelearn/shared';
import { Field } from '@/components/ui/Field';
import { QueryState } from '@/components/ui/QueryState';
import { Link } from '@/i18n/navigation';
import { http } from '@/lib/http';

const card = 'flex flex-col gap-3 rounded-xl bg-white p-4 shadow';
const input = 'rounded-lg border border-slate-300 px-3 py-2';
const button = 'self-start rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60';

const scheduleForm = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(1).max(120),
  when: z.string().min(1),
  durationMin: z.coerce.number().int().min(15).max(240),
});
const assignForm = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(2).max(120),
  description: z.string().max(2000),
  due: z.string(),
  maxScore: z.coerce.number().int().min(1).max(1000),
});

function CourseSelect({ courses, ...rest }: { courses: CourseSummary[] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const t = useTranslations('dash');
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold">
      {t('course')}
      <select className={input} {...rest}>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>{c.title}</option>
        ))}
      </select>
    </label>
  );
}

function ScheduleForm({ courses }: { courses: CourseSummary[] }) {
  const t = useTranslations();
  const qc = useQueryClient();
  const { register, handleSubmit, reset, formState } = useForm<z.infer<typeof scheduleForm>>({
    resolver: zodResolver(scheduleForm),
    defaultValues: { courseId: courses[0]!.id, title: '', when: '', durationMin: 60 },
  });
  const save = useMutation({
    mutationFn: ({ when, ...v }: z.infer<typeof scheduleForm>) =>
      http('/classes', { method: 'POST', body: JSON.stringify({ ...v, scheduledAt: new Date(when).toISOString() }) }),
    onSuccess: () => {
      reset();
      void qc.invalidateQueries({ queryKey: ['courses'] });
    },
  });
  const bad = (e: unknown) => (e ? t('auth.invalid') : undefined);
  return (
    <form className={card} onSubmit={handleSubmit((v) => save.mutate(v))} noValidate>
      <h2 className="font-semibold">{t('dash.schedule')}</h2>
      <CourseSelect courses={courses} {...register('courseId')} />
      <Field label={t('dash.classTitle')} error={bad(formState.errors.title)} {...register('title')} />
      <Field label={t('dash.when')} type="datetime-local" error={bad(formState.errors.when)} {...register('when')} />
      <Field label={t('teacher.duration')} type="number" error={bad(formState.errors.durationMin)} {...register('durationMin')} />
      {save.isError && <p role="alert" className="text-red-600">{t('common.error')}</p>}
      {save.isSuccess && <p role="status" className="text-emerald-700">{t('dash.scheduled')}</p>}
      <button className={button} disabled={save.isPending}>{t('dash.scheduleButton')}</button>
    </form>
  );
}

function AssignForm({ courses }: { courses: CourseSummary[] }) {
  const t = useTranslations();
  const qc = useQueryClient();
  const { register, handleSubmit, reset, formState } = useForm<z.infer<typeof assignForm>>({
    resolver: zodResolver(assignForm),
    defaultValues: { courseId: courses[0]!.id, title: '', description: '', due: '', maxScore: 100 },
  });
  const save = useMutation({
    mutationFn: ({ due, ...v }: z.infer<typeof assignForm>) =>
      http('/assignments', {
        method: 'POST',
        body: JSON.stringify({ ...v, dueAt: due ? new Date(due).toISOString() : undefined }),
      }),
    onSuccess: () => {
      reset();
      void qc.invalidateQueries({ queryKey: ['assignments'] });
    },
  });
  const bad = (e: unknown) => (e ? t('auth.invalid') : undefined);
  return (
    <form className={card} onSubmit={handleSubmit((v) => save.mutate(v))} noValidate>
      <h2 className="font-semibold">{t('dash.assign')}</h2>
      <CourseSelect courses={courses} {...register('courseId')} />
      <Field label={t('dash.assignmentTitle')} error={bad(formState.errors.title)} {...register('title')} />
      <textarea rows={3} aria-label={t('dash.instructions')} placeholder={t('dash.instructions')} className={input} {...register('description')} />
      <Field label={t('dash.due')} type="datetime-local" {...register('due')} />
      <Field label={t('dash.maxScore')} type="number" error={bad(formState.errors.maxScore)} {...register('maxScore')} />
      {save.isError && <p role="alert" className="text-red-600">{t('common.error')}</p>}
      {save.isSuccess && <p role="status" className="text-emerald-700">{t('dash.assigned')}</p>}
      <button className={button} disabled={save.isPending}>{t('dash.assignButton')}</button>
    </form>
  );
}

export default function Page() {
  const t = useTranslations();
  const q = useQuery({
    queryKey: ['courses', 'teaching'],
    queryFn: () => http<{ courses: CourseSummary[] }>('/courses/teaching'),
  });
  return (
    <section className="flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-2xl font-bold">{t('nav.teacher')}</h1>
        <Link href="/assignments" className="text-indigo-600 underline">{t('dash.grading')}</Link>
        <Link href="/teacher/new" className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white">{t('teacher.title')}</Link>
      </div>
      <QueryState query={q}>
        {() => {
          const courses = q.data!.courses;
          if (courses.length === 0) return <p className="text-slate-500">{t('dash.noCourses')}</p>;
          return (
            <>
              <ul className="flex flex-wrap gap-2">
                {courses.map((c) => (
                  <li key={c.id}>
                    <Link href={`/courses/${c.id}`} className="block rounded-lg bg-white px-3 py-2 shadow-sm hover:underline">{c.title}</Link>
                  </li>
                ))}
              </ul>
              <div className="grid gap-4 md:grid-cols-2">
                <ScheduleForm courses={courses} />
                <AssignForm courses={courses} />
              </div>
            </>
          );
        }}
      </QueryState>
    </section>
  );
}

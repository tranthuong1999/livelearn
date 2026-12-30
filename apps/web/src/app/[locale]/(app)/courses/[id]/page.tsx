'use client';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { QueryState } from '@/components/ui/QueryState';
import { useCourse, useCourseAction } from '@/features/learning/api';
import { useRouter } from '@/i18n/navigation';
import { http } from '@/lib/http';

export default function Page() {
  const t = useTranslations();
  const { id } = useParams<{ id: string }>();
  const q = useCourse(id);
  const action = useCourseAction(id);
  const router = useRouter();
  const newClass = useMutation({
    mutationFn: (title: string) =>
      http<{ id: string }>('/classes', {
        method: 'POST',
        body: JSON.stringify({ courseId: id, title, scheduledAt: new Date().toISOString() }),
      }),
    onSuccess: (r) => router.push(`/classroom/${r.id}`),
  });
  return (
    <QueryState query={q}>
      {() => {
        const c = q.data!.course;
        return (
          <section className="flex max-w-2xl flex-col gap-4">
            <div>
              <span className="text-xs font-semibold uppercase text-indigo-600">
                {t(`levels.${c.level}`)}
              </span>
              <h1 className="text-2xl font-bold">{c.title}</h1>
              <p className="text-slate-600">{c.description}</p>
            </div>
            {c.enrolled ? (
              <p className="font-semibold text-emerald-700">
                {t('courses.enrolled')} · {c.progressPct}%
              </p>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ enroll: true })}
                >
                  {t('courses.enroll')}
                </button>
                <span className="text-sm text-slate-500">{t('courses.locked')}</span>
              </div>
            )}
            {c.isOwner && (
              <button
                className="self-start rounded-lg border border-indigo-600 px-4 py-2 font-semibold text-indigo-600 disabled:opacity-60"
                disabled={newClass.isPending}
                onClick={() => newClass.mutate(c.title.slice(0, 120))}
              >
                {t('courses.goLive')}
              </button>
            )}
            {newClass.isError && <p role="alert" className="text-red-600">{t('common.error')}</p>}
            {action.isError && <p role="alert" className="text-red-600">{t('common.error')}</p>}
            <ol className="flex flex-col gap-2">
              {c.lessons.map((l, i) => (
                <li key={l.id} className="rounded-lg bg-white p-4 shadow-sm">
                  <p className="font-semibold">
                    {i + 1}. {l.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {t(`types.${l.type}`)} · {t(`skills.${l.skill}`)}
                  </p>
                  {l.content && <p className="mt-2 text-sm whitespace-pre-wrap">{l.content}</p>}
                  {c.enrolled &&
                    (l.completed ? (
                      <p className="mt-2 text-sm text-emerald-700">✓ {t('courses.done')}</p>
                    ) : (
                      <button
                        className="mt-2 rounded border border-indigo-600 px-3 py-1 text-sm text-indigo-600 disabled:opacity-60"
                        disabled={action.isPending}
                        onClick={() => action.mutate({ lessonId: l.id })}
                      >
                        {t('courses.complete')}
                      </button>
                    ))}
                </li>
              ))}
            </ol>
          </section>
        );
      }}
    </QueryState>
  );
}

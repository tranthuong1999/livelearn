'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { AttemptView, TestResult } from '@livelearn/shared';
import { QueryState } from '@/components/ui/QueryState';
import { TestRunner } from '@/features/test/TestRunner';
import { Link } from '@/i18n/navigation';
import { track } from '@/lib/analytics';
import { http } from '@/lib/http';

export default function Page() {
  const t = useTranslations();
  const qc = useQueryClient();
  const result = useQuery({
    queryKey: ['test-result'],
    queryFn: () => http<{ result: TestResult | null }>('/tests/result'),
  });
  const start = useMutation({
    mutationFn: () => http<AttemptView>('/tests/attempts', { method: 'POST' }),
  });

  const onSubmitted = () => {
    track('test_submit');
    start.reset();
    for (const queryKey of [['test-result'], ['auth', 'me'], ['ranking']]) {
      void qc.invalidateQueries({ queryKey });
    }
  };

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('nav.placement')}</h1>
      {start.data ? (
        <TestRunner key={start.data.attemptId} attempt={start.data} onSubmitted={onSubmitted} />
      ) : (
        <QueryState query={result}>
          {() => {
            const r = result.data!.result;
            return (
              <div className="flex max-w-2xl flex-col gap-4">
                {r && (
                  <div className="rounded-xl bg-white p-4 shadow">
                    <h2 className="font-semibold">{t('test.result')}</h2>
                    <p className="text-3xl font-bold text-indigo-600">
                      {t('test.score', { score: r.totalScore, max: r.maxScore })}
                    </p>
                    <ul className="mt-2">
                      {r.scoreBySkill.map((s) => (
                        <li key={s.skill} className="flex items-center gap-2 text-sm">
                          <span className="w-28">{t(`skills.${s.skill}`)}</span>
                          <progress className="flex-1" max={100} value={s.pct} />
                          <span className="w-10 text-right">{s.pct}%</span>
                        </li>
                      ))}
                    </ul>
                    <h3 className="mt-4 font-semibold">{t('test.path')}</h3>
                    {r.path.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        {r.scoreBySkill.every((s) => s.pct >= 80) ? t('test.strong') : t('common.empty')}
                      </p>
                    ) : (
                      <ol className="list-decimal pl-5">
                        {r.path.map((p) => (
                          <li key={p.lessonId}>
                            <Link href={`/courses/${p.courseId}`} className="text-indigo-600 hover:underline">
                              {p.title}
                            </Link>{' '}
                            <span className="text-xs text-slate-500">{t(`skills.${p.skill}`)}</span>
                            {p.completed && ' ✓'}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
                <p className="text-slate-600">{t('test.intro')}</p>
                {start.isError && <p role="alert" className="text-red-600">{start.error.message}</p>}
                <button
                  className="self-start rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
                  disabled={start.isPending}
                  onClick={() => start.mutate()}
                >
                  {r ? t('test.retake') : t('test.start')}
                </button>
              </div>
            );
          }}
        </QueryState>
      )}
    </section>
  );
}

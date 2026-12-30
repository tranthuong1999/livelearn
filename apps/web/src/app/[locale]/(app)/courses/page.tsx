'use client';
import { useTranslations } from 'next-intl';
import { QueryState } from '@/components/ui/QueryState';
import { useCourses } from '@/features/learning/api';
import { Link } from '@/i18n/navigation';

export default function Page() {
  const t = useTranslations();
  const q = useCourses();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('nav.courses')}</h1>
      <QueryState query={q}>
        {() =>
          q.data!.courses.length === 0 ? (
            <p className="text-slate-500">{t('common.empty')}</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {q.data!.courses.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/courses/${c.id}`}
                    className="flex h-full flex-col gap-2 rounded-xl bg-white p-4 shadow hover:shadow-md"
                  >
                    <span className="text-xs font-semibold uppercase text-indigo-600">
                      {t(`levels.${c.level}`)}
                    </span>
                    <h2 className="font-semibold">{c.title}</h2>
                    <p className="text-sm text-slate-600">{c.description}</p>
                    <p className="mt-auto text-sm text-slate-500">
                      {t('courses.lessons', { count: c.lessonCount })}
                      {c.enrolled && ` · ${t('courses.enrolled')} ${c.progressPct}%`}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}

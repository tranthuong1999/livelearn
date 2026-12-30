'use client';
import { useFormatter, useTranslations } from 'next-intl';
import { QueryState } from '@/components/ui/QueryState';
import { Link } from '@/i18n/navigation';
import { useSchedule } from './api';

export function ClassList() {
  const t = useTranslations('common');
  const format = useFormatter();
  const q = useSchedule();
  return (
    <QueryState query={q}>
      {() =>
        q.data!.classes.length === 0 ? (
          <p className="text-slate-500">{t('empty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {q.data!.classes.map((c) => (
              <li key={c.id} className="rounded-lg bg-white p-3 shadow-sm">
                <p className="text-sm text-indigo-600">
                  {format.dateTime(new Date(c.scheduledAt), { dateStyle: 'full', timeStyle: 'short' })}
                  {' · '}
                  {t('minutes', { count: c.durationMin })}
                </p>
                <Link href={`/courses/${c.courseId}`} className="font-semibold hover:underline">
                  {c.title}
                </Link>
                <p className="text-sm text-slate-500">{c.courseTitle}</p>
                <Link
                  href={c.status === 'ended' ? `/replay/${c.id}` : `/classroom/${c.id}`}
                  className="mt-1 inline-block text-sm font-semibold text-indigo-600 underline"
                >
                  {t(c.status === 'ended' ? 'watch' : c.status === 'live' ? 'joinLive' : 'enterRoom')}
                </Link>
              </li>
            ))}
          </ul>
        )
      }
    </QueryState>
  );
}

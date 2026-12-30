'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { AssignmentView } from '@livelearn/shared';
import { QueryState } from '@/components/ui/QueryState';
import { AssignmentCard } from '@/features/assignments/AssignmentCard';
import { http } from '@/lib/http';

export default function Page() {
  const t = useTranslations();
  const q = useQuery({
    queryKey: ['assignments'],
    queryFn: () => http<{ assignments: AssignmentView[] }>('/assignments'),
  });
  return (
    <section className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('nav.assignments')}</h1>
      <QueryState query={q}>
        {() =>
          q.data!.assignments.length === 0 ? (
            <p className="text-slate-500">{t('common.empty')}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {q.data!.assignments.map((a) => <AssignmentCard key={a.id} a={a} />)}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}

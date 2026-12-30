'use client';
import { useTranslations } from 'next-intl';
import { QueryState } from '@/components/ui/QueryState';
import { useRanking } from '@/features/learning/api';
import { useAuthStore } from '@/stores/auth';

export default function Page() {
  const t = useTranslations();
  const q = useRanking();
  const me = useAuthStore((s) => s.user?.id);
  return (
    <section className="flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('nav.ranking')}</h1>
      <QueryState query={q}>
        {() =>
          q.data!.ranking.length === 0 ? (
            <p className="text-slate-500">{t('common.empty')}</p>
          ) : (
            <ol className="rounded-xl bg-white shadow">
              {q.data!.ranking.map((u, i) => (
                <li key={u.id} className={`flex gap-3 border-b border-slate-100 p-3 ${u.id === me ? 'bg-indigo-50 font-semibold' : ''}`}>
                  <span className="w-6 text-slate-500">{i + 1}</span>
                  <span className="flex-1">{u.displayName}</span>
                  <span>{u.points}</span>
                </li>
              ))}
            </ol>
          )
        }
      </QueryState>
    </section>
  );
}

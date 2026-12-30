'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { BoardSummary } from '@livelearn/shared';
import { QueryState } from '@/components/ui/QueryState';
import { Link, useRouter } from '@/i18n/navigation';
import { http } from '@/lib/http';

export default function Page() {
  const t = useTranslations();
  const router = useRouter();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const q = useQuery({ queryKey: ['boards'], queryFn: () => http<{ boards: BoardSummary[] }>('/boards') });
  const create = useMutation({
    mutationFn: () => http<{ id: string }>('/boards', { method: 'POST', body: JSON.stringify({ title }) }),
    onSuccess: async ({ id }) => {
      await qc.invalidateQueries({ queryKey: ['boards'] });
      router.push(`/boards/${id}`);
    },
  });
  return (
    <section className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('nav.boards')}</h1>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) create.mutate();
        }}
      >
        <input className="flex-1 rounded-lg border border-slate-300 px-3 py-2" aria-label={t('board.newName')} placeholder={t('board.newName')} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="rounded-lg bg-indigo-600 px-4 font-semibold text-white disabled:opacity-60" disabled={create.isPending}>{t('board.create')}</button>
      </form>
      {create.isError && <p role="alert" className="text-red-600">{t('common.error')}</p>}
      <QueryState query={q}>
        {() =>
          q.data!.boards.length === 0 ? (
            <p className="text-slate-500">{t('common.empty')}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {q.data!.boards.map((b) => (
                <li key={b.id}>
                  <Link href={`/boards/${b.id}`} className="block rounded-xl bg-white p-4 shadow hover:shadow-md">
                    <span className="block font-semibold">{b.title}</span>
                    <span className="text-sm text-slate-500">{t(`board.roles.${b.role}`)}</span>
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

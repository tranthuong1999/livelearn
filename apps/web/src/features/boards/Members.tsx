'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { BoardView, UserRef } from '@livelearn/shared';
import { http } from '@/lib/http';
import type { Action } from './api';

export function Members({ board, run }: { board: BoardView; run: (a: Action) => void }) {
  const t = useTranslations('board');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const users = useQuery({
    queryKey: ['user-search', search],
    queryFn: () => http<{ users: UserRef[] }>(`/users/search?q=${encodeURIComponent(search)}`),
    enabled: search.trim().length > 0,
  });
  const owner = board.role === 'owner';
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {board.members.map((m) => (
        <span key={m.id} className="rounded-full bg-white px-3 py-1 shadow-sm">
          {m.displayName} · {t(`roles.${m.role}`)}
          {owner && m.role !== 'owner' && (
            <button aria-label={`${t('removeMember')} ${m.displayName}`} className="ml-1" onClick={() => run({ path: `/members/${m.id}`, method: 'DELETE' })}>✕</button>
          )}
        </span>
      ))}
      {owner && (
        <span className="relative flex gap-1">
          <input className="rounded-lg border border-slate-300 px-2 py-1" aria-label={t('invite')} placeholder={t('invite')} value={search} onChange={(e) => setSearch(e.target.value)} />
          <select aria-label={t('role')} className="rounded-lg border border-slate-300 px-1" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
            <option value="editor">{t('roles.editor')}</option>
            <option value="viewer">{t('roles.viewer')}</option>
          </select>
          {search.trim() && !!users.data?.users.length && (
            <ul className="absolute top-full z-10 w-full rounded-lg bg-white shadow-lg">
              {users.data.users.map((u) => (
                <li key={u.id}>
                  <button className="w-full p-2 text-left hover:bg-slate-100" onClick={() => { run({ path: '/members', method: 'POST', body: { userId: u.id, role } }); setSearch(''); }}>
                    {u.displayName}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </span>
      )}
    </div>
  );
}

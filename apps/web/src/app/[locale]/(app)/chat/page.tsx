'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { UserRef } from '@livelearn/shared';
import { chatKeys, fetchConversations } from '@/features/chat/api';
import dynamic from 'next/dynamic';
import { http } from '@/lib/http';

// react-virtuoso chỉ tải khi mở một cuộc trò chuyện.
const Thread = dynamic(() => import('@/features/chat/Thread').then((m) => m.Thread), { ssr: false });

export default function Page() {
  const t = useTranslations();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const list = useQuery({ queryKey: chatKeys.conversations, queryFn: fetchConversations });
  const users = useQuery({
    queryKey: ['user-search', search],
    queryFn: () => http<{ users: UserRef[] }>(`/users/search?q=${encodeURIComponent(search)}`),
    enabled: search.trim().length > 0,
  });
  const open = useMutation({
    mutationFn: (userId: string) =>
      http<{ id: string }>('/conversations', { method: 'POST', body: JSON.stringify({ userId }) }),
    onSuccess: async ({ id }) => {
      await qc.invalidateQueries({ queryKey: chatKeys.conversations });
      setSelected(id);
      setSearch('');
    },
  });
  const current = list.data?.conversations.find((c) => c.id === selected);

  return (
    <section className="flex h-[calc(100dvh-6rem)] gap-4 md:h-[calc(100dvh-4rem)]">
      <div className={`w-full shrink-0 flex-col gap-2 md:flex md:w-64 ${current ? 'hidden' : 'flex'}`}>
        <input
          className="rounded-lg border border-slate-300 px-3 py-2"
          aria-label={t('chat.search')}
          placeholder={t('chat.search')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search.trim() && (
          <ul className="rounded-lg bg-white shadow">
            {users.data?.users.map((u) => (
              <li key={u.id}>
                <button className="w-full p-2 text-left hover:bg-slate-100" onClick={() => open.mutate(u.id)}>
                  {u.displayName}
                </button>
              </li>
            ))}
            {users.data?.users.length === 0 && <li className="p-2 text-sm text-slate-500">{t('common.empty')}</li>}
          </ul>
        )}
        <ul className="flex-1 overflow-y-auto">
          {list.data?.conversations.map((c) => (
            <li key={c.id}>
              <button
                className={`flex w-full items-center gap-2 rounded-lg p-2 text-left ${c.id === selected ? 'bg-indigo-100' : 'hover:bg-slate-100'}`}
                onClick={() => setSelected(c.id)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{c.peer.displayName}</span>
                  <span className="block truncate text-sm text-slate-500">{c.lastText}</span>
                </span>
                {c.unread > 0 && <span className="rounded-full bg-red-600 px-2 text-xs text-white">{c.unread}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {current ? (
        <Thread key={current.id} conversation={current} onBack={() => setSelected(null)} />
      ) : (
        <p className="m-auto hidden text-slate-500 md:block">{t('chat.pick')}</p>
      )}
    </section>
  );
}

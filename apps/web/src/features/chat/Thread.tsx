'use client';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { Virtuoso } from 'react-virtuoso';
import type { ConversationView } from '@livelearn/shared';
import { useCallStore } from '@/features/calls/store';
import { http } from '@/lib/http';
import { useAuthStore } from '@/stores/auth';
import { chatKeys, sendMessage, useOutbox, type MessagePage } from './api';

const START = 1_000_000;

export function Thread({ conversation, onBack }: { conversation: ConversationView; onBack: () => void }) {
  const t = useTranslations();
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user?.id);
  const startCall = useCallStore((s) => s.start);
  const { id, unread, peer } = conversation;
  const [text, setText] = useState('');

  const q = useInfiniteQuery({
    queryKey: chatKeys.messages(id),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      http<MessagePage>(`/conversations/${id}/messages${pageParam ? `?before=${pageParam}` : ''}`),
    getNextPageParam: (last) => last.nextCursor,
  });
  const outbox = useOutbox((s) => s.items);

  const messages = useMemo(() => {
    const saved = (q.data?.pages.flatMap((p) => p.messages) ?? []).slice().reverse();
    return [
      ...saved.map((m) => ({ ...m, pending: false, failed: false })),
      ...outbox
        .filter((o) => o.conversationId === id)
        .map((o) => ({ ...o, id: o.clientId, senderId: me!, pending: !o.failed })),
    ];
  }, [q.data, outbox, id, me]);
  // Giữ nguyên vị trí cuộn khi nạp thêm tin cũ ở đầu danh sách.
  const older = q.data?.pages.slice(1).reduce((n, p) => n + p.messages.length, 0) ?? 0;

  useEffect(() => {
    const read = () => {
      if (unread > 0 && document.visibilityState === 'visible') {
        void http(`/conversations/${id}/read`, { method: 'POST' }).then(() =>
          qc.invalidateQueries({ queryKey: chatKeys.conversations }),
        );
      }
    };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, [id, unread, qc]);

  const submit = () => {
    const value = text.trim();
    if (!value) return;
    setText('');
    void sendMessage(qc, id, value, crypto.randomUUID());
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col rounded-xl bg-white shadow">
      <header className="flex items-center justify-between border-b border-slate-100 p-3">
        <button className="mr-2 md:hidden" aria-label={t('common.back')} onClick={onBack}>←</button>
        <h2 className="flex-1 font-semibold">{peer.displayName}</h2>
        <button className="rounded border border-indigo-600 px-3 py-1 text-sm text-indigo-600" onClick={() => void startCall(peer.id)}>
          {t('call.videoCall')}
        </button>
      </header>
      <div className="flex-1">
        {q.isPending ? (
          <p className="p-3 text-slate-500">{t('common.loading')}</p>
        ) : q.isError && !q.data ? (
          <button className="p-3 text-red-600 underline" onClick={() => void q.refetch()}>{t('common.retry')}</button>
        ) : (
          <Virtuoso
            data={messages}
            firstItemIndex={START - older}
            initialTopMostItemIndex={Math.max(0, messages.length - 1)}
            followOutput="smooth"
            alignToBottom
            startReached={() => q.hasNextPage && !q.isFetchingNextPage && void q.fetchNextPage()}
            computeItemKey={(_, m) => m.clientId + m.senderId}
            itemContent={(_, m) => (
              <div className={`flex px-3 py-1 ${m.senderId === me ? 'justify-end' : 'justify-start'}`}>
                <div className="max-w-[75%]">
                  <p className={`rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap ${m.senderId === me ? 'bg-indigo-600 text-white' : 'bg-slate-100'} ${m.pending ? 'opacity-60' : ''}`}>
                    {m.text}
                  </p>
                  {m.failed && (
                    <p role="alert" className="text-right text-xs text-red-600">
                      {t('chat.failed')}{' '}
                      <button className="underline" onClick={() => void sendMessage(qc, id, m.text, m.clientId)}>{t('common.retry')}</button>{' '}
                      <button className="underline" onClick={() => useOutbox.getState().remove(m.clientId)}>{t('chat.discard')}</button>
                    </p>
                  )}
                </div>
              </div>
            )}
          />
        )}
      </div>
      <form
        className="flex gap-2 border-t border-slate-100 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2"
          aria-label={t('chat.placeholder')}
          placeholder={t('chat.placeholder')}
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="rounded-lg bg-indigo-600 px-4 font-semibold text-white">{t('chat.send')}</button>
      </form>
    </div>
  );
}

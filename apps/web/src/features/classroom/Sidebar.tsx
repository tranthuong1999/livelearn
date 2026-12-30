'use client';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { ClassDetail } from '@livelearn/shared';
import { ApiError, http } from '@/lib/http';
import { useClassStore } from './store';

const EMOJI = ['👍', '❤️', '😂', '👏'];

export function Sidebar({ info }: { info: ClassDetail }) {
  const t = useTranslations('classroom');
  const { messages, participants, muted, status } = useClassStore();
  const [text, setText] = useState('');
  const [isQuestion, setQuestion] = useState(false);
  const base = `/classes/${info.id}`;

  const post = useMutation({
    mutationFn: (body: { kind: string; text: string }) =>
      http<void>(`${base}/messages`, { method: 'POST', body: JSON.stringify(body) }),
  });
  const act = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: object }) =>
      http<void>(`${base}${path}`, { method: 'POST', body: JSON.stringify(body ?? {}) }),
  });
  const disabled = muted || status !== 'live';
  const moderate = (userId: string, action: 'mute' | 'unmute' | 'kick') =>
    act.mutate({ path: `/participants/${userId}`, body: { action } });
  // Mỗi người một dòng dù mở nhiều tab.
  const people = [...new Map(Object.values(participants).map((u) => [u.id, u])).values()];
  const sorted = [...messages].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return (
    <aside className="flex h-80 shrink-0 flex-col gap-2 rounded-xl bg-white p-3 shadow lg:h-auto lg:w-80">
      {info.isTeacher && (
        <div>
          <h2 className="font-semibold">{t('participants', { count: people.length })}</h2>
          <ul className="max-h-32 overflow-y-auto text-sm">
            {people.map((u) => (
              <li key={u.id} className="flex gap-2">
                <span className="flex-1">{u.displayName}</span>
                <button className="underline" onClick={() => moderate(u.id, 'mute')}>{t('mute')}</button>
                <button className="underline" onClick={() => moderate(u.id, 'unmute')}>{t('unmute')}</button>
                <button className="text-red-600 underline" onClick={() => moderate(u.id, 'kick')}>{t('kick')}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ul className="flex-1 overflow-y-auto text-sm">
        {sorted.map((m) => (
          <li key={m.id} className={`rounded p-1 ${m.pinned ? 'bg-amber-100' : ''}`}>
            <b>{m.user.displayName}: </b>
            {m.kind === 'question' && <span aria-label={t('question')}>❓ </span>}
            {m.text}
            {info.isTeacher && m.kind === 'question' && (
              <button className="ml-2 text-indigo-600 underline" onClick={() => act.mutate({ path: `/messages/${m.id}/pin` })}>
                {t(m.pinned ? 'unpin' : 'pin')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {muted && <p className="text-sm text-amber-700">{t('youAreMuted')}</p>}
      {(post.isError || act.isError) && (
        <p role="alert" className="text-sm text-red-600">{(post.error ?? act.error) instanceof ApiError ? (post.error ?? act.error)!.message : t('failed')}</p>
      )}
      <div className="flex gap-1">
        {EMOJI.map((e) => (
          <button key={e} disabled={disabled} className="rounded border px-2 disabled:opacity-40" onClick={() => post.mutate({ kind: 'reaction', text: e })}>
            {e}
          </button>
        ))}
      </div>
      <form
        className="flex flex-col gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          post.mutate({ kind: isQuestion ? 'question' : 'chat', text }, { onSuccess: () => setText('') });
        }}
      >
        <label className="flex gap-1 text-sm">
          <input type="checkbox" checked={isQuestion} onChange={(e) => setQuestion(e.target.checked)} />
          {t('question')}
        </label>
        <div className="flex gap-2">
          <input
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1"
            aria-label={t('say')}
            placeholder={t('say')}
            maxLength={500}
            disabled={disabled}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button className="rounded-lg bg-indigo-600 px-3 text-white disabled:opacity-40" disabled={disabled || post.isPending}>
            {t('send')}
          </button>
        </div>
      </form>
    </aside>
  );
}

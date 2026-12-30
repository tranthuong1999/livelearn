'use client';
import { useQuery } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import type { CallView } from '@livelearn/shared';
import { QueryState } from '@/components/ui/QueryState';
import { useCallStore } from '@/features/calls/store';
import { http } from '@/lib/http';
import { useAuthStore } from '@/stores/auth';

export default function Page() {
  const t = useTranslations();
  const format = useFormatter();
  const me = useAuthStore((s) => s.user?.id);
  const startCall = useCallStore((s) => s.start);
  const q = useQuery({ queryKey: ['calls'], queryFn: () => http<{ calls: CallView[] }>('/calls') });
  return (
    <section className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('nav.calls')}</h1>
      <QueryState query={q}>
        {() =>
          q.data!.calls.length === 0 ? (
            <p className="text-slate-500">{t('call.hint')}</p>
          ) : (
            <ul className="rounded-xl bg-white shadow">
              {q.data!.calls.map((c) => {
                const outgoing = c.caller.id === me;
                const other = outgoing ? c.callee : c.caller;
                return (
                  <li key={c.id} className="flex items-center gap-3 border-b border-slate-100 p-3">
                    <span aria-hidden>{outgoing ? '↗' : '↙'}</span>
                    <span className="flex-1">
                      <span className="block font-semibold">{other.displayName}</span>
                      <span className="text-sm text-slate-500">
                        {format.dateTime(new Date(c.startedAt), { dateStyle: 'medium', timeStyle: 'short' })}
                        {' · '}
                        {t(`call.status.${c.status}`)}
                        {c.durationSec !== null && ` · ${Math.floor(c.durationSec / 60)}:${String(c.durationSec % 60).padStart(2, '0')}`}
                      </span>
                    </span>
                    <button className="text-indigo-600 underline" onClick={() => void startCall(other.id)}>{t('call.again')}</button>
                  </li>
                );
              })}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}

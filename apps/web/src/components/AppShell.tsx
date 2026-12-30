'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useCurrentUser, useLogout } from '@/features/auth/hooks';
import { CallOverlay } from '@/features/calls/CallOverlay';
import { chatKeys, fetchConversations } from '@/features/chat/api';
import { useRealtime } from '@/features/realtime/useRealtime';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { useAuthStore } from '@/stores/auth';
import { LanguageSwitcher } from './LanguageSwitcher';

export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const router = useRouter();
  const pathname = usePathname();
  useCurrentUser();
  const user = useAuthStore((s) => s.user);
  const logout = useLogout();
  const { notice, dismiss } = useRealtime(user?.id);
  const chats = useQuery({ queryKey: chatKeys.conversations, queryFn: fetchConversations, enabled: !!user });
  const unread = chats.data?.conversations.reduce((n, c) => n + c.unread, 0) ?? 0;

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 flex-col gap-2 border-r border-slate-200 bg-white p-4">
        <span className="mb-4 text-xl font-bold text-indigo-600">LiveLearn</span>
        {(['dashboard', 'chat', 'calls', 'courses', 'schedule', 'placement', 'assignments', 'boards', 'ranking', 'settings'] as const).map(
          (key) => (
            <Link
              key={key}
              href={key === 'placement' ? '/placement-test' : `/${key}`}
              className="rounded px-2 py-1 hover:bg-slate-100"
            >
              {t(key)}
              {key === 'chat' && unread > 0 && (
                <span className="ml-2 rounded-full bg-red-600 px-2 text-xs text-white">{unread}</span>
              )}
            </Link>
          ),
        )}
        {(user?.role === 'teacher' || user?.role === 'admin') && (
          <Link href="/teacher" className="rounded px-2 py-1 hover:bg-slate-100">
            {t('teacher')}
          </Link>
        )}
        {user?.role === 'admin' && (
          <Link href="/admin/tags" className="rounded px-2 py-1 hover:bg-slate-100">
            {t('admin')}
          </Link>
        )}
        <div className="mt-auto flex flex-col gap-2">
          <LanguageSwitcher />
          <button
            className="rounded border border-slate-300 px-2 py-1 text-left text-sm hover:bg-slate-100"
            onClick={() => logout.mutate(undefined, { onSuccess: () => router.replace('/login') })}
          >
            {t('logout')}
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-8">
        {notice && pathname !== `/classroom/${notice.classId}` && (
          <p role="status" className="mb-4 flex gap-3 rounded-lg bg-emerald-100 p-3 text-emerald-900">
            <span className="flex-1">
              {t('classLive')}{' '}
              <Link href={`/classroom/${notice.classId}`} className="font-semibold underline" onClick={dismiss}>
                {notice.title}
              </Link>
            </span>
            <button onClick={dismiss} aria-label="close">✕</button>
          </p>
        )}
        {children}
      </main>
      <CallOverlay />
    </div>
  );
}

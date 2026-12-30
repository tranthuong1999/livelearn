'use client';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { QueryState } from '@/components/ui/QueryState';
import { useMyCourses } from '@/features/learning/api';
import { ClassList } from '@/features/learning/ClassList';
import { useAuthStore } from '@/stores/auth';

// Recharts khá nặng: chỉ tải khi vào dashboard.
const ProgressChart = dynamic(() => import('@/features/learning/ProgressChart'), { ssr: false });

function ForbiddenNotice() {
  const t = useTranslations();
  const forbidden = useSearchParams().has('forbidden');
  if (!forbidden) return null;
  return <p className="rounded bg-amber-100 p-3 text-amber-800">{t('forbidden')}</p>;
}

export default function DashboardPage() {
  const t = useTranslations();
  const user = useAuthStore((s) => s.user);
  const mine = useMyCourses();
  return (
    <section className="flex max-w-3xl flex-col gap-6">
      <Suspense>
        <ForbiddenNotice />
      </Suspense>
      {user && (
        <div>
          <h1 className="text-2xl font-bold">{t('dashboard.welcome', { name: user.displayName })}</h1>
          <p className="text-slate-600">
            {t('dashboard.role', { role: t(`roles.${user.role}`) })} ·{' '}
            {t('dashboard.points', { points: user.points })}
          </p>
        </div>
      )}
      <div>
        <h2 className="mb-2 font-semibold">{t('courses.myProgress')}</h2>
        <QueryState query={mine}>
          {() =>
            mine.data!.courses.length === 0 ? (
              <p className="text-slate-500">{t('common.empty')}</p>
            ) : (
              <ProgressChart
                data={mine.data!.courses.map((c) => ({ name: c.title, value: c.progressPct }))}
              />
            )
          }
        </QueryState>
      </div>
      <div>
        <h2 className="mb-2 font-semibold">{t('courses.upcoming')}</h2>
        <ClassList />
      </div>
    </section>
  );
}

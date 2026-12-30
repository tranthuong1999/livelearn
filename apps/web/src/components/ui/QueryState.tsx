'use client';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

interface Props {
  query: { isPending: boolean; isError: boolean; refetch: () => unknown };
  children: () => ReactNode;
}

export function QueryState({ query, children }: Props) {
  const t = useTranslations('common');
  if (query.isPending) return <p className="text-slate-500">{t('loading')}</p>;
  if (query.isError) {
    return (
      <p role="alert" className="text-red-600">
        {t('error')}{' '}
        <button className="underline" onClick={() => query.refetch()}>
          {t('retry')}
        </button>
      </p>
    );
  }
  return <>{children()}</>;
}

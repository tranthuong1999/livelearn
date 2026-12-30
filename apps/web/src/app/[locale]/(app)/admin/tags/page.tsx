'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { TagView } from '@livelearn/shared';
import { LessonTable } from '@/features/admin/LessonTable';
import { TagManager } from '@/features/admin/TagManager';
import { http } from '@/lib/http';

export default function Page() {
  const t = useTranslations('admin');
  const [filter, setFilter] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const tags = useQuery({ queryKey: ['admin', 'tags'], queryFn: () => http<{ tags: TagView[] }>('/admin/tags') });
  const list = tags.data?.tags ?? [];
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <TagManager tags={list} filter={filter} onFilter={(f) => { setFilter(f); setPage(1); }} />
      <LessonTable tags={list} filter={filter} page={page} onPage={setPage} />
    </section>
  );
}

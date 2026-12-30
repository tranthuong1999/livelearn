import { useTranslations } from 'next-intl';
import { ClassList } from '@/features/learning/ClassList';

export default function Page() {
  const t = useTranslations('courses');
  return (
    <section className="flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('upcoming')}</h1>
      <ClassList />
    </section>
  );
}

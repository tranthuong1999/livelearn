import { useTranslations } from 'next-intl';
import { CourseWizard } from '@/features/teacher/CourseWizard';

export default function Page() {
  const t = useTranslations('teacher');
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      <CourseWizard />
    </section>
  );
}

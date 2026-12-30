'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { LESSON_TYPES, LEVELS, SKILLS, createCourseSchema, type CreateCourseInput } from '@livelearn/shared';
import { Field } from '@/components/ui/Field';
import { courseKeys } from '@/features/learning/api';
import { useRouter } from '@/i18n/navigation';
import { http } from '@/lib/http';

const emptyLesson = { title: '', type: 'reading', skill: 'grammar', content: '' } as const;
const STEP_FIELDS = [['title', 'description', 'level'], ['lessons'], ['firstClass']] as const;
const inputCls = 'rounded-lg border border-slate-300 px-3 py-2';

export function CourseWizard() {
  const t = useTranslations();
  const router = useRouter();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const { register, control, handleSubmit, trigger, formState } = useForm<CreateCourseInput>({
    resolver: zodResolver(createCourseSchema),
    mode: 'onTouched',
    defaultValues: {
      title: '',
      description: '',
      level: 'beginner',
      lessons: [{ ...emptyLesson }],
      firstClass: { title: '', scheduledAt: '', durationMin: 60 },
    },
  });
  const lessons = useFieldArray({ control, name: 'lessons' });
  const { errors } = formState;
  const bad = (e: unknown) => (e ? t('teacher.invalid') : undefined);

  const create = useMutation({
    mutationFn: (v: CreateCourseInput) => {
      // datetime-local không có múi giờ: đổi sang ISO theo giờ của trình duyệt.
      const when = v.firstClass?.scheduledAt;
      const firstClass = when ? { ...v.firstClass!, scheduledAt: new Date(when).toISOString() } : undefined;
      return http<{ id: string }>('/courses', { method: 'POST', body: JSON.stringify({ ...v, firstClass }) });
    },
    onSuccess: async ({ id }) => {
      await qc.invalidateQueries({ queryKey: courseKeys.all });
      router.push(`/courses/${id}`);
    },
  });

  const next = async () => {
    if (await trigger([...STEP_FIELDS[step]!])) setStep(step + 1);
  };

  return (
    <form
      className="flex max-w-xl flex-col gap-4 rounded-xl bg-white p-6 shadow"
      onSubmit={(e) => {
        // Enter ở bước 1, 2 chỉ chuyển bước, không submit cả form.
        if (step < 2) {
          e.preventDefault();
          void next();
        } else void handleSubmit((v) => create.mutate(v))(e);
      }}
      noValidate
    >
      <ol className="flex gap-4 text-sm">
        {(['step1', 'step2', 'step3'] as const).map((k, i) => (
          <li key={k} className={i === step ? 'font-bold text-indigo-600' : 'text-slate-400'}>
            {i + 1}. {t(`teacher.${k}`)}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <Field label={t('teacher.courseTitle')} error={bad(errors.title)} {...register('title')} />
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {t('teacher.description')}
            <textarea rows={4} className={inputCls} {...register('description')} />
            {errors.description && <span className="text-red-500">{t('teacher.invalid')}</span>}
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {t('teacher.level')}
            <select className={inputCls} {...register('level')}>
              {LEVELS.map((l) => (
                <option key={l} value={l}>{t(`levels.${l}`)}</option>
              ))}
            </select>
          </label>
        </>
      )}

      {step === 1 && (
        <>
          {lessons.fields.map((f, i) => (
            <fieldset key={f.id} className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3">
              <Field
                label={`${i + 1}. ${t('teacher.lessonTitle')}`}
                error={bad(errors.lessons?.[i]?.title)}
                {...register(`lessons.${i}.title`)}
              />
              <div className="flex gap-2">
                <select aria-label={t('teacher.type')} className={inputCls} {...register(`lessons.${i}.type`)}>
                  {LESSON_TYPES.map((v) => (
                    <option key={v} value={v}>{t(`types.${v}`)}</option>
                  ))}
                </select>
                <select aria-label={t('teacher.skill')} className={inputCls} {...register(`lessons.${i}.skill`)}>
                  {SKILLS.map((v) => (
                    <option key={v} value={v}>{t(`skills.${v}`)}</option>
                  ))}
                </select>
                {lessons.fields.length > 1 && (
                  <button type="button" className="ml-auto text-sm text-red-600" onClick={() => lessons.remove(i)}>
                    {t('teacher.remove')}
                  </button>
                )}
              </div>
              <textarea
                aria-label={t('teacher.content')}
                placeholder={t('teacher.content')}
                rows={2}
                className={inputCls}
                {...register(`lessons.${i}.content`)}
              />
            </fieldset>
          ))}
          <button type="button" className="text-left text-indigo-600" onClick={() => lessons.append({ ...emptyLesson })}>
            + {t('teacher.addLesson')}
          </button>
        </>
      )}

      {step === 2 && (
        <>
          <Field label={t('teacher.classTitle')} {...register('firstClass.title')} />
          <Field label={t('teacher.when')} type="datetime-local" {...register('firstClass.scheduledAt')} />
          <Field
            label={t('teacher.duration')}
            type="number"
            error={bad(errors.firstClass?.durationMin)}
            {...register('firstClass.durationMin')}
          />
        </>
      )}

      {create.isError && <p role="alert" className="text-red-600">{t('common.error')}</p>}
      <div className="flex justify-between">
        <button type="button" disabled={step === 0} className="px-3 py-2 disabled:invisible" onClick={() => setStep(step - 1)}>
          {t('common.back')}
        </button>
        {/* key khác nhau để React không tái dùng nút "Next" thành nút submit giữa chừng cú click */}
        <button
          key={step < 2 ? 'next' : 'create'}
          type="submit"
          disabled={create.isPending}
          className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
        >
          {step < 2 ? t('common.next') : t('teacher.create')}
        </button>
      </div>
    </form>
  );
}

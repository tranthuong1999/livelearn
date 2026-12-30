'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { changePasswordSchema, updateProfileSchema, type PublicUser } from '@livelearn/shared';
import { Field } from '@/components/ui/Field';
import { authKeys } from '@/features/auth/hooks';
import { useRouter } from '@/i18n/navigation';
import { ApiError, http } from '@/lib/http';
import { useAuthStore } from '@/stores/auth';

const card = 'flex flex-col gap-3 rounded-xl bg-white p-4 shadow';
const button = 'self-start rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60';

function ProfileForm({ user }: { user: PublicUser }) {
  const t = useTranslations();
  const router = useRouter();
  const qc = useQueryClient();
  const { register, handleSubmit, formState } = useForm<z.infer<typeof updateProfileSchema>>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { displayName: user.displayName, locale: user.locale },
  });
  const save = useMutation({
    mutationFn: (v: z.infer<typeof updateProfileSchema>) =>
      http<{ user: PublicUser }>('/users/me', { method: 'PATCH', body: JSON.stringify(v) }),
    onSuccess: (data, v) => {
      qc.setQueryData(authKeys.me, data);
      router.replace('/settings', { locale: v.locale });
    },
  });
  return (
    <form className={card} onSubmit={handleSubmit((v) => save.mutate(v))}>
      <h2 className="font-semibold">{t('settings.profile')}</h2>
      <p className="text-sm text-slate-500">{user.email}</p>
      <Field
        label={t('auth.displayName')}
        error={formState.errors.displayName ? t('auth.invalid') : undefined}
        {...register('displayName')}
      />
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t('settings.language')}
        <select className="rounded-lg border border-slate-300 px-3 py-2" {...register('locale')}>
          <option value="en">English</option>
          <option value="ja">日本語</option>
        </select>
      </label>
      {save.isError && <p role="alert" className="text-red-600">{t('common.error')}</p>}
      {save.isSuccess && <p role="status" className="text-emerald-700">{t('common.saved')}</p>}
      <button className={button} disabled={save.isPending}>{t('common.save')}</button>
    </form>
  );
}

function PasswordForm() {
  const t = useTranslations();
  const { register, handleSubmit, formState } = useForm<z.infer<typeof changePasswordSchema>>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });
  const change = useMutation({
    mutationFn: (v: z.infer<typeof changePasswordSchema>) =>
      http<void>('/users/me/password', { method: 'POST', body: JSON.stringify(v) }),
    // Mọi phiên đã bị thu hồi: đăng nhập lại.
    onSuccess: async () => {
      await http<void>('/auth/logout', { method: 'POST' });
      window.location.assign('/login');
    },
  });
  const bad = (e: unknown) => (e ? t('auth.invalid') : undefined);
  return (
    <form className={card} onSubmit={handleSubmit((v) => change.mutate(v))}>
      <h2 className="font-semibold">{t('settings.password')}</h2>
      <Field label={t('settings.current')} type="password" autoComplete="current-password" error={bad(formState.errors.currentPassword)} {...register('currentPassword')} />
      <Field label={t('settings.new')} type="password" autoComplete="new-password" error={bad(formState.errors.newPassword)} {...register('newPassword')} />
      {change.isError && (
        <p role="alert" className="text-red-600">
          {change.error instanceof ApiError && change.error.code === 'BAD_PASSWORD'
            ? t('settings.BAD_PASSWORD')
            : t('common.error')}
        </p>
      )}
      <button className={button} disabled={change.isPending}>{t('settings.change')}</button>
    </form>
  );
}

export default function Page() {
  const t = useTranslations('nav');
  const user = useAuthStore((s) => s.user);
  return (
    <section className="flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('settings')}</h1>
      {user && <ProfileForm user={user} />}
      <PasswordForm />
    </section>
  );
}

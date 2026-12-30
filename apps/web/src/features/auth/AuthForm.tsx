'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { loginSchema, registerSchema } from '@livelearn/shared';
import { Field } from '@/components/ui/Field';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/http';
import { authApi } from './api';
import { track } from '@/lib/analytics';

const registerForm = registerSchema.extend({ role: z.enum(['student', 'teacher']) });
type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerForm>;

/** Chỉ cho phép quay lại đường dẫn nội bộ. */
function safeNext(raw: string | null) {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/dashboard';
}

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const t = useTranslations('auth');
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const isLogin = mode === 'login';

  const form = useForm<RegisterValues>({
    resolver: zodResolver(isLogin ? (loginSchema as never) : registerForm),
    defaultValues: { email: '', password: '', displayName: '', role: 'student' },
  });
  const { register, handleSubmit, formState, watch } = form;
  const role = watch('role');

  const mutation = useMutation({
    mutationFn: (v: RegisterValues) =>
      isLogin ? authApi.login(v as LoginValues) : authApi.register(v),
    onSuccess: () => {
      track(isLogin ? 'login' : 'sign_up');
      // next có thể đã chứa prefix locale; dùng location để giữ nguyên.
      if (/^\/(en|ja)(\/|$)/.test(next)) window.location.assign(next);
      else router.replace(next as '/dashboard');
    },
  });

  const err = mutation.error;
  const errMsg =
    err instanceof ApiError && err.code && t.has(err.code) ? t(err.code) : err ? t('generic') : null;
  const fieldErr = (k: keyof RegisterValues) => (formState.errors[k] ? t('invalid') : undefined);

  return (
    <form
      onSubmit={handleSubmit((v) => mutation.mutate(v))}
      className="flex flex-col gap-4 rounded-xl bg-white p-6 shadow"
      noValidate
    >
      <h2 className="text-xl font-semibold">{t(isLogin ? 'loginTitle' : 'registerTitle')}</h2>
      {!isLogin && (
        <Field label={t('displayName')} error={fieldErr('displayName')} {...register('displayName')} />
      )}
      <Field label={t('email')} type="email" error={fieldErr('email')} {...register('email')} />
      <Field
        label={t('password')}
        type="password"
        autoComplete={isLogin ? 'current-password' : 'new-password'}
        error={fieldErr('password')}
        {...register('password')}
      />
      {!isLogin && (
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('role')}
          <select className="rounded-lg border border-slate-300 px-3 py-2" {...register('role')}>
            <option value="student">{t('student')}</option>
            <option value="teacher">{t('teacher')}</option>
          </select>
        </label>
      )}
      {!isLogin && role === 'teacher' && (
        <Field label={t('inviteCode')} autoComplete="off" {...register('inviteCode')} />
      )}
      {errMsg && <p role="alert" className="text-sm text-red-600">{errMsg}</p>}
      <button
        type="submit"
        disabled={mutation.isPending}
        className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
      >
        {t(isLogin ? 'submitLogin' : 'submitRegister')}
      </button>
      <p className="text-sm text-slate-600">
        {t(isLogin ? 'noAccount' : 'haveAccount')}{' '}
        <Link href={isLogin ? '/register' : '/login'} className="text-indigo-600 underline">
          {t(isLogin ? 'submitRegister' : 'submitLogin')}
        </Link>
      </p>
    </form>
  );
}

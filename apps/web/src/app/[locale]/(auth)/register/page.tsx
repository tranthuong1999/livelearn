import { Suspense } from 'react';
import { AuthForm } from '@/features/auth/AuthForm';

export default function Page() {
  return (
    <Suspense>
      <AuthForm mode="register" />
    </Suspense>
  );
}

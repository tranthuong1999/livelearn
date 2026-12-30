import type { ReactNode } from 'react';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-indigo-600">LiveLearn</h1>
        <LanguageSwitcher />
      </div>
      {children}
    </main>
  );
}

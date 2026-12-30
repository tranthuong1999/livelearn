'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { track } from '@/lib/analytics';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

// Sự kiện có thể bắn trước khi component mount nên giữ ở cấp module.
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((l) => l());
    track('pwa_install');
  });
}

export function ServiceWorker() {
  useEffect(() => {
    // Chỉ bật ở production: khi dev, cache sẽ làm khó hiểu.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js');
    }
  }, []);
  return null;
}

export function InstallButton() {
  const t = useTranslations('nav');
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const update = () => setAvailable(!!deferred);
    update();
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);
  if (!available) return null;
  return (
    <button
      className="rounded bg-indigo-600 px-2 py-1 text-sm font-semibold text-white"
      onClick={async () => {
        await deferred?.prompt();
        deferred = null;
        setAvailable(false);
      }}
    >
      {t('install')}
    </button>
  );
}

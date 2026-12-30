'use client';
import { useLocale } from 'next-intl';
import { useParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

export function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  return (
    <select
      aria-label="Language"
      value={locale}
      className="rounded border border-slate-300 bg-white px-2 py-1 text-sm"
      onChange={(e) =>
        // @ts-expect-error params khớp với pathname hiện tại
        router.replace({ pathname, params }, { locale: e.target.value })
      }
    >
      {routing.locales.map((l) => (
        <option key={l} value={l}>
          {l === 'en' ? 'English' : '日本語'}
        </option>
      ))}
    </select>
  );
}

import { redirect } from '@/i18n/navigation';

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  // Middleware đã chặn người chưa đăng nhập; tới đây thì vào dashboard.
  redirect({ href: '/dashboard', locale });
}

import { jwtVerify } from 'jose';
import createIntlMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, SESSION_COOKIE, type Role } from '@livelearn/shared';
import { routing } from './i18n/routing';

const intl = createIntlMiddleware(routing);
const PUBLIC = ['/login', '/register'];
// Prefix -> các role được vào
const ROLE_RULES: [string, Role[]][] = [
  ['/admin', ['admin']],
  ['/teacher', ['teacher', 'admin']],
];

const secret = () => new TextEncoder().encode(process.env.JWT_SECRET_WEB ?? '');

async function readRole(token: string | undefined): Promise<Role | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return (payload.role as Role) ?? null;
  } catch {
    return null;
  }
}

export default async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const locale = routing.locales.find((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));

  // Chưa có locale trong URL: để next-intl tự redirect.
  if (!locale) return intl(req);

  const path = pathname.slice(locale.length + 1) || '/';
  const isPublic = PUBLIC.some((p) => path === p || path.startsWith(`${p}/`));
  const role = await readRole(req.cookies.get(ACCESS_COOKIE)?.value);

  if (isPublic) {
    if (role) return NextResponse.redirect(new URL(`/${locale}/dashboard`, req.url));
    return intl(req);
  }

  if (!role) {
    const alreadyTried = req.nextUrl.searchParams.has('_rr');
    if (req.cookies.has(SESSION_COOKIE) && !alreadyTried) {
      // Access token hết hạn: cấp lại ở server rồi quay về đúng trang.
      const back = new URLSearchParams(search);
      back.set('_rr', '1');
      const next = `${pathname}?${back.toString()}`;
      return NextResponse.redirect(
        new URL(`/api/auth/refresh-redirect?next=${encodeURIComponent(next)}`, req.url),
      );
    }
    const login = new URL(`/${locale}/login`, req.url);
    login.searchParams.set('next', pathname);
    return NextResponse.redirect(login);
  }

  if (path === '/') return NextResponse.redirect(new URL(`/${locale}/dashboard`, req.url));

  for (const [prefix, allowed] of ROLE_RULES) {
    if ((path === prefix || path.startsWith(`${prefix}/`)) && !allowed.includes(role)) {
      return NextResponse.redirect(new URL(`/${locale}/dashboard?forbidden=1`, req.url));
    }
  }
  return intl(req);
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};

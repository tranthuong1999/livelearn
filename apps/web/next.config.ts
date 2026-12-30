import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// Đọc .env ở gốc monorepo (biến đã có sẵn trong môi trường được giữ nguyên).
const rootEnv = resolve(process.cwd(), '../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const config: NextConfig = {
  transpilePackages: ['@livelearn/shared'],
  // Cho phép build ra thư mục khác để không đè lên .next của dev server đang chạy.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Proxy /api sang backend để cookie nằm cùng origin với web.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${process.env.API_URL}/api/:path*` }];
  },
};

export default withNextIntl(config);

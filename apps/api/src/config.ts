import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.string().default('development'),
  MONGO_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32).optional(),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  // Đăng ký Teacher cần mã này. Production mà để trống thì không ai tự đăng ký Teacher được.
  TEACHER_INVITE_CODE: z.string().optional(),
  // Số proxy đứng trước API (để lấy đúng IP client khi deploy).
  TRUST_PROXY: z.coerce.number().default(0),
});

export const config = schema.parse(process.env);
export const isProd = config.NODE_ENV === 'production';

if (isProd && config.JWT_SECRET.startsWith('change-me')) {
  throw new Error('JWT_SECRET is still the example value; set a random secret before deploying');
}

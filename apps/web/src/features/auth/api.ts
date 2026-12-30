import type { LoginInput, PublicUser, RegisterInput } from '@livelearn/shared';
import { http } from '@/lib/http';

export const authApi = {
  login: (b: LoginInput) =>
    http<{ user: PublicUser }>('/auth/login', { method: 'POST', body: JSON.stringify(b) }),
  register: (b: RegisterInput) =>
    http<{ user: PublicUser }>('/auth/register', { method: 'POST', body: JSON.stringify(b) }),
  me: () => http<{ user: PublicUser }>('/auth/me'),
  logout: () => http<void>('/auth/logout', { method: 'POST' }),
};

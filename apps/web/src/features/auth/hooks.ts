'use client';
import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from './api';
import { useAuthStore } from '@/stores/auth';

export const authKeys = { me: ['auth', 'me'] as const };

/** Đồng bộ /me (TanStack Query) vào Zustand để component nào cũng đọc được user. */
export function useCurrentUser() {
  const setUser = useAuthStore((s) => s.setUser);
  const q = useQuery({ queryKey: authKeys.me, queryFn: authApi.me, retry: false });
  useEffect(() => {
    if (q.data) setUser(q.data.user);
    if (q.isError) setUser(null);
  }, [q.data, q.isError, setUser]);
  return q;
}

export function useLogout() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  return useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      setUser(null);
      qc.clear();
    },
  });
}

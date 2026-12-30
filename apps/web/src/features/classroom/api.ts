'use client';
import { useQuery } from '@tanstack/react-query';
import type { ClassDetail } from '@livelearn/shared';
import { http } from '@/lib/http';

export const useClassDetail = (id: string) =>
  useQuery({
    queryKey: ['class', id],
    queryFn: () => http<{ class: ClassDetail }>(`/classes/${id}`),
    // Trạng thái trong phòng do WebSocket cập nhật; không refetch ngầm.
    refetchOnWindowFocus: false,
    staleTime: 0,
    gcTime: 0,
  });

'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BoardView } from '@livelearn/shared';
import { http } from '@/lib/http';
import { reorder, type Move } from './reorder';

type Data = { board: BoardView };

export const useBoard = (id: string) =>
  useQuery({ queryKey: ['board', id], queryFn: () => http<Data>(`/boards/${id}`) });

export interface Action {
  path: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  body?: object;
  /** Có giá trị thì cập nhật cache ngay, lỗi thì hoàn tác. */
  move?: Move;
}

export function useBoardAction(id: string) {
  const qc = useQueryClient();
  const key = ['board', id];
  return useMutation({
    mutationKey: key,
    // Các thao tác trên cùng board chạy tuần tự để server nhận đúng thứ tự.
    scope: { id: `board-${id}` },
    mutationFn: ({ path, method, body }: Action) =>
      http<void>(`/boards/${id}${path}`, { method, body: body ? JSON.stringify(body) : undefined }),
    onMutate: async ({ move }) => {
      if (!move) return {};
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Data>(key);
      if (previous) qc.setQueryData<Data>(key, { board: reorder(previous.board, move) });
      return { previous };
    },
    onError: (_e, _v, context) => {
      if (context?.previous) qc.setQueryData(key, context.previous);
    },
    onSettled: () => {
      if (qc.isMutating({ mutationKey: key }) === 1) return qc.invalidateQueries({ queryKey: key });
    },
  });
}

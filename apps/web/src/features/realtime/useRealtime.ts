'use client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useCallStore } from '@/features/calls/store';
import { chatKeys, upsertMessage } from '@/features/chat/api';
import { realtime } from '@/lib/realtime';

export interface LiveNotice {
  classId: string;
  title: string;
}

/** Mở socket khi đã đăng nhập và nối sự kiện toàn cục (chat, cuộc gọi, thông báo). */
export function useRealtime(userId: string | undefined) {
  const qc = useQueryClient();
  const [notice, setNotice] = useState<LiveNotice | null>(null);

  useEffect(() => {
    if (!userId) return;
    const offs = [
      // Sau khi mất mạng: nạp lại dữ liệu có thể đã lỡ.
      realtime.onReady((reconnected) => {
        if (reconnected) {
          for (const queryKey of [chatKeys.conversations, ['messages'], ['calls'], ['courses'], ['boards'], ['board']]) {
            void qc.invalidateQueries({ queryKey });
          }
        }
      }),
      realtime.on('message', ({ message }) => {
        upsertMessage(qc, message);
        void qc.invalidateQueries({ queryKey: chatKeys.conversations });
      }),
      realtime.on('call', ({ call, peerConnId }) => {
        useCallStore.getState().onCall(call, peerConnId);
        void qc.invalidateQueries({ queryKey: ['calls'] });
      }),
      realtime.on('signal', (e) => useCallStore.getState().onSignal(e.room, e.from, e.data)),
      realtime.on('board', ({ boardId }) => {
        // Đang có thao tác kéo thả chờ server: mutation sẽ tự refetch khi xong.
        if (!qc.isMutating({ mutationKey: ['board', boardId] })) {
          void qc.invalidateQueries({ queryKey: ['board', boardId] });
        }
        void qc.invalidateQueries({ queryKey: ['boards'] });
      }),
      realtime.on('notify', ({ classId, title }) => {
        setNotice({ classId, title });
        void qc.invalidateQueries({ queryKey: ['courses'] });
        if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
          new Notification(title);
        }
      }),
    ];
    realtime.connect();
    return () => {
      offs.forEach((off) => off());
      useCallStore.getState().reset();
      realtime.disconnect();
    };
  }, [userId, qc]);

  return { notice, dismiss: () => setNotice(null) };
}

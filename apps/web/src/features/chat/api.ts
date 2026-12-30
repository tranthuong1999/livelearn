import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import type { ChatMessage, ConversationView } from '@livelearn/shared';
import { http } from '@/lib/http';

export interface MessagePage {
  messages: ChatMessage[];
  nextCursor: string | null;
}
export type MessageData = InfiniteData<MessagePage, string | null>;

export const chatKeys = {
  conversations: ['conversations'] as const,
  messages: (id: string) => ['messages', id] as const,
};

export const fetchConversations = () => http<{ conversations: ConversationView[] }>('/conversations');

/** Thêm tin vào trang mới nhất, bỏ qua nếu đã có (echo từ WebSocket). */
export function upsertMessage(qc: QueryClient, message: ChatMessage) {
  qc.setQueryData<MessageData>(chatKeys.messages(message.conversationId), (data) => {
    if (!data || data.pages.some((p) => p.messages.some((m) => m.id === message.id))) return data;
    const [first, ...rest] = data.pages;
    return { ...data, pages: [{ ...first!, messages: [message, ...first!.messages] }, ...rest] };
  });
  useOutbox.getState().remove(message.clientId);
}

export interface Pending {
  conversationId: string;
  clientId: string;
  text: string;
  failed: boolean;
}

interface Outbox {
  items: Pending[];
  put: (p: Pending) => void;
  remove: (clientId: string) => void;
}

/** Tin đang gửi / gửi lỗi: để ngoài cache server nên refetch không làm mất. */
export const useOutbox = create<Outbox>((set) => ({
  items: [],
  put: (p) =>
    set((s) => ({
      items: s.items.some((i) => i.clientId === p.clientId)
        ? s.items.map((i) => (i.clientId === p.clientId ? p : i))
        : [...s.items, p],
    })),
  remove: (clientId) => set((s) => ({ items: s.items.filter((i) => i.clientId !== clientId) })),
}));

export async function sendMessage(qc: QueryClient, conversationId: string, text: string, clientId: string) {
  const pending = { conversationId, clientId, text, failed: false };
  useOutbox.getState().put(pending);
  try {
    const { message } = await http<{ message: ChatMessage }>(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text, clientId }),
    });
    upsertMessage(qc, message);
    void qc.invalidateQueries({ queryKey: chatKeys.conversations });
  } catch {
    useOutbox.getState().put({ ...pending, failed: true });
  }
}

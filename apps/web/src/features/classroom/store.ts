import { create } from 'zustand';
import type { ClassMessageView, ClassStatus, UserRef } from '@livelearn/shared';

export type Phase = 'waiting' | 'live' | 'reconnecting' | 'ended' | 'removed';

interface State {
  status: ClassStatus;
  removed: boolean;
  lostTeacher: boolean;
  remote: MediaStream | null;
  muted: boolean;
  quality: 'good' | 'fair' | 'poor' | null;
  messages: ClassMessageView[];
  participants: Record<string, UserRef>; // connId -> user
  reactions: { id: string; text: string }[];
  set: (p: Partial<State>) => void;
  upsert: (m: ClassMessageView) => void;
  reset: () => void;
}

const initial = {
  status: 'scheduled' as ClassStatus,
  removed: false,
  lostTeacher: false,
  remote: null,
  muted: false,
  quality: null,
  messages: [],
  participants: {},
  reactions: [],
};

export const useClassStore = create<State>((set) => ({
  ...initial,
  set,
  upsert: (m) =>
    set((s) => {
      if (m.kind === 'reaction') {
        setTimeout(() => set((x) => ({ reactions: x.reactions.filter((r) => r.id !== m.id) })), 3000);
        return { reactions: [...s.reactions, { id: m.id, text: m.text }] };
      }
      return {
        messages: s.messages.some((x) => x.id === m.id)
          ? s.messages.map((x) => (x.id === m.id ? m : x))
          : [...s.messages, m],
      };
    }),
  reset: () => set(initial),
}));

export const selectPhase = (s: State, isTeacher: boolean): Phase => {
  if (s.removed) return 'removed';
  if (s.status === 'ended') return 'ended';
  if (s.status === 'scheduled') return 'waiting';
  return !isTeacher && (s.lostTeacher || !s.remote) ? 'reconnecting' : 'live';
};

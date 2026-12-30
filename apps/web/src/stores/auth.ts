import { create } from 'zustand';
import type { PublicUser } from '@livelearn/shared';

interface AuthState {
  user: PublicUser | null;
  setUser: (u: PublicUser | null) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
}));

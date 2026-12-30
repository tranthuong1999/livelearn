'use client';
import { create } from 'zustand';
import type { CallView } from '@livelearn/shared';
import { track } from '@/lib/analytics';
import { ApiError, http } from '@/lib/http';
import { realtime } from '@/lib/realtime';
import { createPeer, getMedia, stopStream, type Peer, type Signal } from '@/lib/rtc';

export type CallPhase = 'idle' | 'outgoing' | 'ringing' | 'connected' | 'ended';
export type CallError = 'media' | 'BUSY' | 'generic' | null;

interface CallState {
  phase: CallPhase;
  call: CallView | null;
  local: MediaStream | null;
  remote: MediaStream | null;
  micOn: boolean;
  camOn: boolean;
  error: CallError;
  start: (calleeId: string) => Promise<void>;
  accept: () => Promise<void>;
  hangUp: () => Promise<void>;
  toggle: (kind: 'audio' | 'video') => void;
  onCall: (call: CallView, peerConnId?: string) => void;
  onSignal: (room: string, from: string, data: unknown) => void;
  reset: () => void;
}

let peer: Peer | null = null;
let busy = false;

const errorOf = (e: unknown): CallError =>
  e instanceof ApiError ? (e.code === 'BUSY' ? 'BUSY' : 'generic') : 'media';

const room = (call: CallView) => `call:${call.id}`;

export const useCallStore = create<CallState>((set, get) => {
  const cleanup = () => {
    peer?.close();
    peer = null;
    stopStream(get().local);
  };

  const connect = (call: CallView, to: string) => {
    peer = createPeer(room(call), to, (remote) => set({ remote }));
    const local = get().local!;
    local.getTracks().forEach((t) => peer!.pc.addTrack(t, local));
  };

  const finish = () => {
    cleanup();
    set({ phase: 'ended', local: null, remote: null });
    setTimeout(() => get().phase === 'ended' && get().reset(), 2000);
  };

  return {
    phase: 'idle',
    call: null,
    local: null,
    remote: null,
    micOn: true,
    camOn: true,
    error: null,

    async start(calleeId) {
      if (busy || !['idle', 'ended'].includes(get().phase)) return;
      busy = true;
      set({ error: null, micOn: true, camOn: true });
      try {
        const local = await getMedia();
        set({ local });
        const { call } = await http<{ call: CallView }>('/calls', {
          method: 'POST',
          body: JSON.stringify({ calleeId, connId: realtime.connId }),
        });
        set({ phase: 'outgoing', call });
        track('call_start');
      } catch (e) {
        cleanup();
        set({ local: null, error: errorOf(e) });
      } finally {
        busy = false;
      }
    },

    async accept() {
      const { call, phase } = get();
      if (busy || !call || phase !== 'ringing') return;
      busy = true;
      set({ error: null, micOn: true, camOn: true });
      try {
        const local = await getMedia();
        set({ local, phase: 'connected' });
        await http(`/calls/${call.id}/accept`, {
          method: 'POST',
          body: JSON.stringify({ connId: realtime.connId }),
        });
      } catch (e) {
        cleanup();
        set({ local: null, phase: 'ringing', error: errorOf(e) });
      } finally {
        busy = false;
      }
    },

    async hangUp() {
      const { call } = get();
      finish();
      if (call) await http(`/calls/${call.id}/end`, { method: 'POST' }).catch(() => undefined);
    },

    toggle(kind) {
      const key = kind === 'audio' ? 'micOn' : 'camOn';
      const on = !get()[key];
      get().local?.getTracks().filter((t) => t.kind === kind).forEach((t) => (t.enabled = on));
      set({ [key]: on } as Pick<CallState, 'micOn'>);
    },

    onCall(incoming, peerConnId) {
      const { call, phase } = get();
      const mine = call?.id === incoming.id;
      if (incoming.status === 'ringing') {
        // Tab của người gọi không xử lý sự kiện này (đã có từ response POST).
        if (!mine && peerConnId === undefined && ['idle', 'ended'].includes(phase)) {
          set({ call: incoming, phase: 'ringing', error: null });
        }
        return;
      }
      if (!mine) return;
      if (incoming.status === 'connected') {
        if (phase === 'outgoing' && peerConnId) {
          set({ phase: 'connected', call: incoming });
          connect(incoming, peerConnId);
          void peer!.offer();
        } else if (phase === 'ringing') {
          // Đã nhấc máy ở tab khác.
          set({ phase: 'idle', call: null });
        }
        return;
      }
      if (phase !== 'ended' && phase !== 'idle') {
        set({ call: incoming });
        finish();
      }
    },

    onSignal(signalRoom, from, data) {
      const { call, phase } = get();
      if (!call || signalRoom !== room(call) || phase !== 'connected') return;
      if (!peer) connect(call, from);
      peer!.receive(data as Signal);
    },

    reset() {
      cleanup();
      set({ phase: 'idle', call: null, local: null, remote: null, error: null });
    },
  };
});

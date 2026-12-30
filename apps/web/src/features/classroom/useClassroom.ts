'use client';
import { useEffect, useRef, useState } from 'react';
import type { ClassDetail, ClassMessageView } from '@livelearn/shared';
import { track } from '@/lib/analytics';
import { http } from '@/lib/http';
import { realtime } from '@/lib/realtime';
import { createPeer, getMedia, stopStream, type Peer, type Signal } from '@/lib/rtc';
import { useClassStore } from './store';

export function useClassroom(info: ClassDetail) {
  const { id: classId, isTeacher } = info;
  const room = `class:${classId}`;
  const peers = useRef(new Map<string, Peer>());
  const localRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<MediaStreamTrack | null>(null);
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [preview, setPreview] = useState<MediaStream | null>(null);
  const [mediaError, setMediaError] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selected, setSelected] = useState({ camera: '', mic: '' });
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sharing, setSharing] = useState(false);

  // Giáo viên cần có camera/mic trước khi vào phòng để offer luôn kèm track.
  const ready = !isTeacher || !!local;

  const useStream = (stream: MediaStream) => {
    stopStream(localRef.current);
    localRef.current = stream;
    setLocal(stream);
  };

  const startCamera = async (camera = '', mic = '') => {
    setMediaError(false);
    try {
      const stream = await getMedia(camera || undefined, mic || undefined);
      stream.getAudioTracks().forEach((t) => (t.enabled = micOn));
      stream.getVideoTracks().forEach((t) => (t.enabled = camOn));
      useStream(stream);
      setDevices(await navigator.mediaDevices.enumerateDevices());
      setSelected({ camera, mic });
      // Đổi thiết bị giữa buổi: thay track, không cần thương lượng lại.
      for (const { pc } of peers.current.values()) {
        for (const sender of pc.getSenders()) {
          const kind = sender.track?.kind;
          if (kind === 'video' && screenRef.current) continue;
          const track = stream.getTracks().find((t) => t.kind === kind);
          if (track) await sender.replaceTrack(track);
        }
      }
      if (!screenRef.current) setPreview(stream);
    } catch {
      setMediaError(true);
    }
  };

  const toggle = (kind: 'audio' | 'video') => {
    const on = kind === 'audio' ? !micOn : !camOn;
    (kind === 'audio' ? setMicOn : setCamOn)(on);
    localRef.current?.getTracks().filter((t) => t.kind === kind).forEach((t) => (t.enabled = on));
  };

  const replaceVideo = async (track: MediaStreamTrack | null) => {
    for (const { pc } of peers.current.values()) {
      await pc.getSenders().find((s) => s.track?.kind === 'video')?.replaceTrack(track);
    }
  };

  const stopShare = async () => {
    screenRef.current?.stop();
    screenRef.current = null;
    setSharing(false);
    setPreview(localRef.current);
    await replaceVideo(localRef.current?.getVideoTracks()[0] ?? null);
  };

  const share = async () => {
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = screen.getVideoTracks()[0]!;
      track.onended = () => void stopShare();
      screenRef.current = track;
      setSharing(true);
      setPreview(screen);
      await replaceVideo(track);
    } catch {
      // người dùng bấm huỷ
    }
  };

  // Đồng bộ trạng thái ban đầu + lịch sử chat.
  useEffect(() => {
    const store = useClassStore.getState();
    store.reset();
    if (!isTeacher) track('class_join');
    store.set({ status: info.status, muted: info.muted });
    void http<{ messages: ClassMessageView[] }>(`/classes/${classId}/messages`).then(({ messages }) =>
      messages.forEach(useClassStore.getState().upsert),
    );
    return () => {
      stopStream(localRef.current);
      screenRef.current?.stop();
      localRef.current = null;
      screenRef.current = null;
    };
  }, [classId]);

  useEffect(() => {
    if (!ready) return;
    const store = () => useClassStore.getState();
    const map = peers.current;
    const drop = (connId: string) => {
      map.get(connId)?.close();
      map.delete(connId);
    };
    const dropAll = () => [...map.keys()].forEach(drop);

    const offerTo = (connId: string) => {
      drop(connId);
      const peer = createPeer(room, connId);
      const stream = localRef.current!;
      for (const track of stream.getTracks()) {
        peer.pc.addTrack(track.kind === 'video' && screenRef.current ? screenRef.current : track, stream);
      }
      map.set(connId, peer);
      void peer.offer();
    };

    const offs = [
      realtime.onReady(() => {
        dropAll();
        store().set({ participants: {}, remote: null });
        realtime.send({ type: 'class:join', classId });
      }),
      realtime.on('class:status', (e) => e.classId === classId && store().set({ status: e.status })),
      realtime.on('class:message', (e) => e.classId === classId && store().upsert(e.message)),
      realtime.on('class:moderation', (e) => {
        if (e.classId !== classId) return;
        if (e.action === 'kick') {
          dropAll();
          store().set({ removed: true, remote: null });
        } else store().set({ muted: e.action === 'mute' });
      }),
      realtime.on('class:peers', (e) => {
        if (e.classId !== classId) return;
        store().set({ participants: Object.fromEntries(e.peers.map((p) => [p.connId, p.user])) });
        e.peers.forEach((p) => offerTo(p.connId));
      }),
      realtime.on('class:peer-joined', (e) => {
        if (e.classId !== classId) return;
        store().set({ participants: { ...store().participants, [e.connId]: e.user } });
        offerTo(e.connId);
      }),
      realtime.on('class:peer-left', (e) => {
        if (e.classId !== classId) return;
        const { [e.connId]: _gone, ...rest } = store().participants;
        store().set({ participants: rest });
        drop(e.connId);
      }),
      realtime.on('class:teacher-left', (e) => {
        if (e.classId !== classId) return;
        dropAll();
        store().set({ lostTeacher: true, remote: null });
      }),
      realtime.on('signal', (e) => {
        if (e.room !== room) return;
        const data = e.data as Signal;
        // Học viên: mỗi offer mới (giáo viên vào lại) thay kết nối cũ.
        if (!isTeacher && 'description' in data && data.description.type === 'offer') {
          dropAll();
          const peer = createPeer(room, e.from, (remote) => store().set({ remote, lostTeacher: false }));
          peer.pc.onconnectionstatechange = () => {
            if (peer.pc.connectionState === 'failed') {
              store().set({ remote: null });
              realtime.send({ type: 'class:leave', classId });
              realtime.send({ type: 'class:join', classId });
            }
          };
          map.set(e.from, peer);
        }
        map.get(e.from)?.receive(data);
      }),
    ];

    // Chỉ báo chất lượng mạng cho học viên: RTT + tỉ lệ mất gói.
    const stats = isTeacher
      ? undefined
      : setInterval(async () => {
          const peer = [...map.values()][0];
          if (!peer) return store().set({ quality: null });
          let rtt = 0;
          let lost = 0;
          let received = 0;
          (await peer.pc.getStats()).forEach((r) => {
            if (r.type === 'candidate-pair' && r.nominated) rtt = r.currentRoundTripTime ?? 0;
            if (r.type === 'inbound-rtp') {
              lost += r.packetsLost ?? 0;
              received += r.packetsReceived ?? 0;
            }
          });
          const loss = lost / Math.max(1, lost + received);
          store().set({ quality: rtt > 0.4 || loss > 0.08 ? 'poor' : rtt > 0.2 || loss > 0.02 ? 'fair' : 'good' });
        }, 3000);

    return () => {
      clearInterval(stats);
      offs.forEach((off) => off());
      realtime.send({ type: 'class:leave', classId });
      dropAll();
    };
  }, [classId, ready]);

  return { local, preview, mediaError, devices, selected, micOn, camOn, sharing, startCamera, toggle, share, stopShare };
}

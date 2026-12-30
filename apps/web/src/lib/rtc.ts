import { realtime } from './realtime';

export type Signal =
  | { description: RTCSessionDescriptionInit }
  | { candidate: RTCIceCandidateInit };

// TURN cần khi hai máy ở mạng chặt (NAT đối xứng); khai báo qua biến NEXT_PUBLIC_TURN_*.
const turn = process.env.NEXT_PUBLIC_TURN_URL;
const ICE: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    ...(turn
      ? [
          {
            urls: turn,
            username: process.env.NEXT_PUBLIC_TURN_USERNAME,
            credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
          },
        ]
      : []),
  ],
};

/**
 * Một kết nối WebRTC, báo hiệu qua WebSocket. Chỉ một phía gọi `offer()`
 * (người gọi / giáo viên) nên không có xung đột offer.
 * Đây là chỗ thay bằng OpenTok khi có API key.
 */
export function createPeer(room: string, to: string, onStream?: (s: MediaStream) => void) {
  const pc = new RTCPeerConnection(ICE);
  const pending: RTCIceCandidateInit[] = [];
  let chain = Promise.resolve();
  const send = (data: Signal) => realtime.send({ type: 'signal', room, to, data });

  pc.onicecandidate = (e) => e.candidate && send({ candidate: e.candidate.toJSON() });
  pc.ontrack = (e) => e.streams[0] && onStream?.(e.streams[0]);

  return {
    pc,
    async offer() {
      await pc.setLocalDescription(await pc.createOffer());
      send({ description: pc.localDescription! });
    },
    /** Xử lý tuần tự để candidate không đến trước remote description. */
    receive(signal: Signal) {
      chain = chain.then(async () => {
        try {
          if ('candidate' in signal) {
            if (pc.remoteDescription) await pc.addIceCandidate(signal.candidate);
            else pending.push(signal.candidate);
            return;
          }
          await pc.setRemoteDescription(signal.description);
          for (const c of pending.splice(0)) await pc.addIceCandidate(c);
          if (signal.description.type === 'offer') {
            await pc.setLocalDescription(await pc.createAnswer());
            send({ description: pc.localDescription! });
          }
        } catch (e) {
          if (pc.signalingState !== 'closed') console.warn('rtc', e);
        }
      });
    },
    close: () => pc.close(),
  };
}

export type Peer = ReturnType<typeof createPeer>;

/** Xin quyền camera + mic; máy không có camera thì lùi về chỉ audio. */
export async function getMedia(cameraId?: string, micId?: string) {
  const audio = micId ? { deviceId: { exact: micId } } : true;
  const video = cameraId ? { deviceId: { exact: cameraId } } : true;
  try {
    return await navigator.mediaDevices.getUserMedia({ audio, video });
  } catch {
    return await navigator.mediaDevices.getUserMedia({ audio });
  }
}

export const stopStream = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());

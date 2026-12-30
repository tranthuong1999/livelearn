import type { CallView } from '@livelearn/shared';
import { Call } from '../../models/realtime.js';
import { closeRoom, members, sendToUser } from '../../realtime/hub.js';
import { userRefs } from '../users/ref.js';

export const RING_TIMEOUT_MS = 30_000;
export const callRoom = (id: string) => `call:${id}`;

type CallDoc = InstanceType<typeof Call>;

export async function toCallViews(calls: CallDoc[]): Promise<CallView[]> {
  const ref = await userRefs(calls.flatMap((c) => [c.callerId, c.calleeId]));
  return calls.map((c) => ({
    id: c._id.toString(),
    caller: ref(c.callerId),
    callee: ref(c.calleeId),
    status: c.status as CallView['status'],
    startedAt: c.createdAt.toISOString(),
    durationSec:
      c.connectedAt && c.endedAt ? Math.round((c.endedAt.getTime() - c.connectedAt.getTime()) / 1000) : null,
  }));
}

export async function notifyCall(call: CallDoc, peerConnId?: string) {
  const [view] = await toCallViews([call]);
  sendToUser(String(call.callerId), { type: 'call', call: view!, peerConnId });
  sendToUser(String(call.calleeId), { type: 'call', call: view! });
  return view!;
}

/** Chuyển trạng thái nguyên tử; trả null nếu cuộc gọi không còn ở trạng thái `from`. */
export async function finishCall(id: string, from: string[], status: 'ended' | 'missed' | 'rejected') {
  const call = await Call.findOneAndUpdate(
    { _id: id, status: { $in: from } },
    { status, endedAt: new Date() },
    { new: true },
  );
  if (!call) return null;
  closeRoom(callRoom(id));
  await notifyCall(call);
  return call;
}

/** Mất kết nối của một bên thì kết thúc cuộc gọi. */
export async function onCallDisconnect(room: string) {
  const id = room.slice('call:'.length);
  if (members(room).length < 2) {
    (await finishCall(id, ['connected'], 'ended')) ?? (await finishCall(id, ['ringing'], 'missed'));
  }
}

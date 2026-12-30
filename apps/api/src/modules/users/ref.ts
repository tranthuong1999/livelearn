import type { UserRef } from '@livelearn/shared';
import { User } from '../../models/User.js';

export async function userRefs(ids: unknown[]) {
  const users = await User.find({ _id: { $in: ids } }, { displayName: 1 }).lean();
  const map = new Map(users.map((u) => [u._id.toString(), u.displayName]));
  return (id: unknown): UserRef => ({ id: String(id), displayName: map.get(String(id)) ?? '?' });
}

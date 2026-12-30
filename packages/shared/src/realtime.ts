import { z } from 'zod';

export const sendMessageSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  clientId: z.string().min(8).max(64),
});
export const startCallSchema = z.object({ calleeId: z.string(), connId: z.string() });
export const classMessageSchema = z.object({
  kind: z.enum(['chat', 'question', 'reaction']),
  text: z.string().trim().min(1).max(500),
});
export const moderateSchema = z.object({ action: z.enum(['mute', 'unmute', 'kick']) });
export const createClassSchema = z.object({
  courseId: z.string(),
  title: z.string().trim().min(1).max(120),
  scheduledAt: z.string().datetime(),
  durationMin: z.number().int().min(15).max(240).default(60),
});
export const recordingSchema = z.object({
  url: z.string().url().max(500).regex(/^https?:\/\//),
});

export interface UserRef {
  id: string;
  displayName: string;
}
export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  clientId: string;
  text: string;
  createdAt: string;
}
export interface ConversationView {
  id: string;
  peer: UserRef;
  lastText: string;
  updatedAt: string;
  unread: number;
}
export type CallStatus = 'ringing' | 'connected' | 'ended' | 'missed' | 'rejected';
export interface CallView {
  id: string;
  caller: UserRef;
  callee: UserRef;
  status: CallStatus;
  startedAt: string;
  durationSec: number | null;
}
export type ClassStatus = 'scheduled' | 'live' | 'ended';
export interface ClassDetail {
  id: string;
  courseId: string;
  title: string;
  status: ClassStatus;
  scheduledAt: string;
  isTeacher: boolean;
  muted: boolean;
  recordingUrl: string | null;
  positionSec: number;
}
export interface ClassMessageView {
  id: string;
  user: UserRef;
  kind: 'chat' | 'question' | 'reaction';
  text: string;
  pinned: boolean;
}

/** Sự kiện server đẩy xuống client qua WebSocket. */
export type ServerEvent =
  | { type: 'hello'; connId: string }
  | { type: 'message'; message: ChatMessage }
  | { type: 'call'; call: CallView; peerConnId?: string }
  | { type: 'signal'; room: string; from: string; data: unknown }
  | { type: 'class:peers'; classId: string; peers: { connId: string; user: UserRef }[] }
  | { type: 'class:peer-joined'; classId: string; connId: string; user: UserRef }
  | { type: 'class:peer-left'; classId: string; connId: string }
  | { type: 'class:teacher-left'; classId: string }
  | { type: 'class:status'; classId: string; status: ClassStatus }
  | { type: 'class:message'; classId: string; message: ClassMessageView }
  | { type: 'class:moderation'; classId: string; action: 'mute' | 'unmute' | 'kick' }
  | { type: 'board'; boardId: string }
  | { type: 'notify'; kind: 'class_live'; classId: string; title: string };

export type ClientEvent =
  | { type: 'signal'; room: string; to: string; data: unknown }
  | { type: 'class:join'; classId: string }
  | { type: 'class:leave'; classId: string };

import { Schema, model } from 'mongoose';

const id = (name: string) => ({ type: Schema.Types.ObjectId, ref: name, required: true });

const conversationSchema = new Schema(
  {
    // "idNhỏ:idLớn" => mỗi cặp chỉ có một cuộc trò chuyện.
    key: { type: String, required: true, unique: true },
    memberIds: [id('User')],
    lastText: { type: String, default: '' },
    unread: { type: Map, of: Number, default: {} },
  },
  { timestamps: true },
);
conversationSchema.index({ memberIds: 1, updatedAt: -1 });

const messageSchema = new Schema(
  {
    conversationId: id('Conversation'),
    senderId: id('User'),
    clientId: { type: String, required: true },
    text: { type: String, required: true },
  },
  { timestamps: true },
);
messageSchema.index({ conversationId: 1, _id: -1 });
// Gửi lại (retry) cùng clientId không tạo tin trùng.
messageSchema.index({ conversationId: 1, senderId: 1, clientId: 1 }, { unique: true });

const callSchema = new Schema(
  {
    callerId: id('User'),
    calleeId: id('User'),
    status: {
      type: String,
      enum: ['ringing', 'connected', 'ended', 'missed', 'rejected'],
      default: 'ringing',
    },
    connectedAt: Date,
    endedAt: Date,
  },
  { timestamps: true },
);
callSchema.index({ callerId: 1, createdAt: -1 });
callSchema.index({ calleeId: 1, createdAt: -1 });

const classMessageSchema = new Schema(
  {
    classId: id('ClassSession'),
    userId: id('User'),
    kind: { type: String, enum: ['chat', 'question', 'reaction'], required: true },
    text: { type: String, required: true },
    pinned: { type: Boolean, default: false },
  },
  { timestamps: true },
);
classMessageSchema.index({ classId: 1, createdAt: 1 });

const replaySchema = new Schema({
  userId: id('User'),
  classId: id('ClassSession'),
  positionSec: { type: Number, default: 0 },
});
replaySchema.index({ userId: 1, classId: 1 }, { unique: true });

export const Conversation = model('Conversation', conversationSchema);
export const Message = model('Message', messageSchema);
export const Call = model('Call', callSchema);
export const ClassMessage = model('ClassMessage', classMessageSchema);
export const ReplayProgress = model('ReplayProgress', replaySchema);

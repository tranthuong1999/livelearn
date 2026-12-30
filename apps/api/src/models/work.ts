import { Schema, model } from 'mongoose';
import { TAG_CATEGORIES } from '@livelearn/shared';

const id = (name: string) => ({ type: Schema.Types.ObjectId, ref: name, required: true });

const tagSchema = new Schema({
  name: { type: String, required: true },
  category: { type: String, enum: TAG_CATEGORIES, required: true },
  slug: { type: String, required: true, unique: true },
});

const assignmentSchema = new Schema(
  {
    courseId: id('Course'),
    title: { type: String, required: true },
    description: { type: String, default: '' },
    dueAt: { type: Date, default: null },
    maxScore: { type: Number, default: 100 },
  },
  { timestamps: true },
);
assignmentSchema.index({ courseId: 1, createdAt: -1 });

const submissionSchema = new Schema(
  {
    assignmentId: id('Assignment'),
    studentId: id('User'),
    content: { type: String, required: true },
    score: { type: Number, default: null },
    feedback: { type: String, default: '' },
    submittedAt: { type: Date, required: true },
  },
  { timestamps: true },
);
submissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });

const boardSchema = new Schema(
  {
    title: { type: String, required: true },
    members: [{ _id: false, userId: id('User'), role: { type: String, required: true } }],
  },
  { timestamps: true },
);
boardSchema.index({ 'members.userId': 1 });

const columnSchema = new Schema({
  boardId: id('Board'),
  title: { type: String, required: true },
  position: { type: Number, required: true },
});
columnSchema.index({ boardId: 1, position: 1 });

const cardSchema = new Schema({
  boardId: id('Board'),
  columnId: id('Column'),
  title: { type: String, required: true },
  description: { type: String, default: '' },
  assigneeId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  position: { type: Number, required: true },
});
cardSchema.index({ boardId: 1, columnId: 1, position: 1 });

export const Tag = model('Tag', tagSchema);
export const Assignment = model('Assignment', assignmentSchema);
export const Submission = model('Submission', submissionSchema);
export const Board = model('Board', boardSchema);
export const Column = model('Column', columnSchema);
export const Card = model('Card', cardSchema);

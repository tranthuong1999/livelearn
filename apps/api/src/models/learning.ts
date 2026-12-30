import { Schema, model } from 'mongoose';
import { LESSON_TYPES, LEVELS, SKILLS } from '@livelearn/shared';

const ref = (name: string) => ({ type: Schema.Types.ObjectId, ref: name, required: true });

const courseSchema = new Schema(
  {
    teacherId: ref('User'),
    title: { type: String, required: true },
    description: { type: String, required: true },
    level: { type: String, enum: LEVELS, required: true },
  },
  { timestamps: true },
);

const lessonSchema = new Schema({
  courseId: ref('Course'),
  title: { type: String, required: true },
  type: { type: String, enum: LESSON_TYPES, required: true },
  skill: { type: String, enum: SKILLS, required: true },
  content: { type: String, default: '' },
  tagIds: [{ type: Schema.Types.ObjectId, ref: 'Tag' }],
  order: { type: Number, required: true },
});
lessonSchema.index({ courseId: 1, order: 1 });
// Lọc nhiều điều kiện ở CMS.
lessonSchema.index({ tagIds: 1, skill: 1 });

const enrollmentSchema = new Schema({ userId: ref('User'), courseId: ref('Course') }, { timestamps: true });
enrollmentSchema.index({ userId: 1, courseId: 1 }, { unique: true });

const lessonProgressSchema = new Schema(
  { userId: ref('User'), lessonId: ref('Lesson'), courseId: ref('Course') },
  { timestamps: true },
);
lessonProgressSchema.index({ userId: 1, lessonId: 1 }, { unique: true });

const classSchema = new Schema({
  courseId: ref('Course'),
  teacherId: ref('User'),
  title: { type: String, required: true },
  scheduledAt: { type: Date, required: true, index: true },
  durationMin: { type: Number, default: 60 },
  status: { type: String, enum: ['scheduled', 'live', 'ended'], default: 'scheduled' },
  mutedIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  bannedIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  recordingUrl: { type: String, default: null },
});

export const Course = model('Course', courseSchema);
export const Lesson = model('Lesson', lessonSchema);
export const Enrollment = model('Enrollment', enrollmentSchema);
export const LessonProgress = model('LessonProgress', lessonProgressSchema);
export const ClassSession = model('ClassSession', classSchema);

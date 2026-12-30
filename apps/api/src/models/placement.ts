import { Schema, model } from 'mongoose';
import { SKILLS } from '@livelearn/shared';

const questionSchema = new Schema(
  {
    type: { type: String, enum: ['mcq', 'fill_blank', 'listening'], required: true },
    skill: { type: String, enum: SKILLS, required: true },
    prompt: { type: String, required: true },
    options: { type: [String], default: [] },
    // Câu nghe: trình duyệt đọc bằng SpeechSynthesis, không cần file audio.
    speechText: { type: String, default: null },
    answer: { type: String, required: true },
    points: { type: Number, default: 10 },
  },
  { _id: true },
);

const placementTestSchema = new Schema({
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  durationSec: { type: Number, required: true },
  questions: [questionSchema],
});

const attemptSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    testId: { type: Schema.Types.ObjectId, ref: 'PlacementTest', required: true },
    expiresAt: { type: Date, required: true },
    answers: { type: Map, of: String, default: {} },
    status: { type: String, enum: ['in_progress', 'submitted'], default: 'in_progress' },
    totalScore: Number,
    maxScore: Number,
    scoreBySkill: [{ _id: false, skill: String, score: Number, max: Number, pct: Number }],
    pathLessonIds: [{ type: Schema.Types.ObjectId, ref: 'Lesson' }],
    submittedAt: Date,
  },
  { timestamps: true },
);
// Mỗi user chỉ có một bài đang làm cho mỗi test.
attemptSchema.index(
  { userId: 1, testId: 1 },
  { unique: true, partialFilterExpression: { status: 'in_progress' } },
);

export const PlacementTest = model('PlacementTest', placementTestSchema);
export const TestAttempt = model('TestAttempt', attemptSchema);

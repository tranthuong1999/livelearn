import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { ClassSession, Course, Lesson } from '../models/learning.js';
import { PlacementTest } from '../models/placement.js';
import { connectMongo } from './mongo.js';
import { courses, questions } from './seed-data.js';

// Chạy lại nhiều lần được: chỉ thêm những gì còn thiếu, không xóa dữ liệu.
await connectMongo(process.env.MONGO_URI!);

// Giáo viên mẫu có mật khẩu ngẫu nhiên, không ai đăng nhập được.
const teacher =
  (await User.findOne({ email: 'sample.teacher@livelearn.invalid' })) ??
  (await User.create({
    email: 'sample.teacher@livelearn.invalid',
    passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 10),
    displayName: 'Sample Teacher',
    role: 'teacher',
  }));

let added = 0;
for (const [i, c] of courses.entries()) {
  if (await Course.exists({ teacherId: teacher._id, title: c.title })) continue;
  const course = await Course.create({ ...c, teacherId: teacher._id });
  await Lesson.insertMany(c.lessons.map((l, order) => ({ ...l, order, courseId: course._id })));
  await ClassSession.create({
    courseId: course._id,
    teacherId: teacher._id,
    title: `${c.title} — live Q&A`,
    scheduledAt: new Date(Date.now() + (i + 1) * 24 * 3600_000),
    durationMin: 60,
  });
  added++;
}

await PlacementTest.updateOne(
  { slug: 'english-placement' },
  { $setOnInsert: { title: 'English placement test', durationSec: 600, questions } },
  { upsert: true },
);

console.log(`Seed done: ${added} new course(s), placement test ready.`);
await mongoose.disconnect();

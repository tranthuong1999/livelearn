import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { connectMongo } from './mongo.js';

// Admin không tự đăng ký được: nâng quyền một tài khoản đã có.
const email = process.argv[2]?.toLowerCase();
if (!email) {
  console.error('Usage: npm run db:make-admin -- email@example.com');
  process.exit(1);
}
await connectMongo(process.env.MONGO_URI!);
const r = await User.updateOne({ email }, { role: 'admin' });
console.log(r.matchedCount ? `${email} is now admin. Log out and log in again.` : `No user ${email}`);
await mongoose.disconnect();
process.exit(r.matchedCount ? 0 : 1);

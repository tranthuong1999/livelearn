import mongoose from 'mongoose';

export async function connectMongo(uri: string) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // Chỉ TẠO index còn thiếu (unique/TTL). Không dùng syncIndexes vì nó xóa index lạ
  // trên collection có sẵn của DB dùng chung.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

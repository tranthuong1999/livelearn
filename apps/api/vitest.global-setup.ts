import { MongoBinary } from 'mongodb-memory-server';

// Tải binary MongoDB một lần trước khi các file test chạy song song; nếu không, trên máy sạch
// (CI) chúng cùng tải và tranh nhau file khóa.
export default async function setup() {
  await MongoBinary.getPath({ version: '6.0.14' });
}

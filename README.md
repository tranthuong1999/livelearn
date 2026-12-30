# LiveLearn

Roadmap, kiến trúc và ERD: xem [index.md](index.md).

## Chạy local

```bash
nvm use                      # Node 20
cp .env.example .env         # JWT_SECRET_WEB phải bằng JWT_SECRET
npm install
npm test -w @livelearn/api   # lần đầu tự tải binary MongoDB 6.0.14
npm run dev:db               # terminal 1: MongoDB :27017 (hoặc: docker compose up -d)
npm run dev:api              # terminal 2: http://localhost:4000
npm run dev:web              # terminal 3: http://localhost:3000
```

Dữ liệu mẫu (khóa học, placement test): `npm run db:seed`. Chạy lại nhiều lần được, không xóa gì.

Dùng MongoDB Atlas thì đặt `MONGO_URI` trong `.env` (có `/livelearn` ở cuối host) và bỏ qua `dev:db`.

Real-time: web mở WebSocket thẳng tới `ws://localhost:4000/ws` (đổi bằng `NEXT_PUBLIC_WS_URL`); `CORS_ORIGIN` phải đúng địa chỉ web. Để thử chat/gọi, dùng hai cửa sổ (một ẩn danh) với hai tài khoản.

Quyền admin (CMS gắn tag): đăng ký tài khoản như thường, chạy `npm run db:make-admin -- email@cua-ban`, rồi đăng xuất và đăng nhập lại.

# LiveLearn

Nền tảng học trực tuyến và giao tiếp: khóa học, placement test, chat, gọi video, lớp livestream,
chấm bài, CMS gắn tag và Kanban. Giao diện tiếng Anh / tiếng Nhật, cài được như app (PWA).

**Stack:** Next.js (App Router) · React · TypeScript · Zustand · TanStack Query · React Hook Form + Zod ·
Tailwind · Material UI (admin) · React DnD · Express · MongoDB · WebSocket · WebRTC

## Kiến trúc

```mermaid
flowchart LR
  B[Trình duyệt] -->|HTTP + cookie| W[Next.js<br/>middleware chặn route theo role]
  W -->|proxy /api| A[Express API]
  B <-->|WebSocket: sự kiện + báo hiệu| A
  B <-.->|WebRTC: video, audio| B2[Trình duyệt khác]
  A --> M[(MongoDB)]
  S[packages/shared<br/>schema Zod + type] --- W
  S --- A
```

Chi tiết module, ERD và roadmap: [index.md](index.md). Hướng dẫn deploy: [docs/DEPLOY.md](docs/DEPLOY.md).

## Chạy local

```bash
nvm use                      # Node 20
cp .env.example .env         # JWT_SECRET_WEB phải bằng JWT_SECRET
npm install
npm test                     # lần đầu tự tải MongoDB 6.0.14 cho test
npm run dev:db               # terminal 1 (bỏ qua nếu dùng Atlas trong MONGO_URI)
npm run db:seed              # dữ liệu mẫu, chạy lại được
npm run dev:api              # terminal 2: http://localhost:4000
npm run dev:web              # terminal 3: http://localhost:3000
```

Quyền admin (CMS gắn tag): đăng ký tài khoản, chạy `npm run db:make-admin -- email`, đăng nhập lại.
Thử chat / gọi / lớp live: hai cửa sổ (một ẩn danh), hai tài khoản.

## Kiểm thử

```bash
npm run typecheck
npm test          # unit + tích hợp API (MongoDB thật trong bộ nhớ)
npm run e2e       # trình duyệt, cần Google Chrome; chạy một phần: npm run e2e -- realtime
```

## Giới hạn hiện tại

- Video dùng WebRTC trực tiếp (chưa dùng OpenTok); lớp livestream là mesh, hợp nhóm nhỏ.
- Chưa có push notification (FCM) và chưa tự ghi hình buổi học.
- API chạy một instance (trạng thái phòng nằm trong bộ nhớ).
- Chưa sửa/xóa được khóa học.

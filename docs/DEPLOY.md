# Deploy

API giữ kết nối WebSocket và trạng thái phòng trong bộ nhớ, nên cần host chạy liên tục
(Render, Railway, Fly.io) với **một instance**. Vercel chỉ dùng cho web.

## 1. Database (MongoDB Atlas)

- Dùng một database user riêng cho production, mật khẩu ngẫu nhiên.
- Network Access: cho phép IP của host API (gói miễn phí không có IP cố định thì phải mở `0.0.0.0/0`,
  khi đó mật khẩu mạnh là lớp bảo vệ chính).

## 2. API (Render, dùng `render.yaml` + `Dockerfile`)

New → Blueprint → chọn repo, rồi điền:

| Biến | Giá trị |
|---|---|
| `MONGO_URI` | connection string Atlas, có `/livelearn` |
| `JWT_SECRET` | `openssl rand -base64 48` |
| `CORS_ORIGIN` | URL web trên Vercel, không có `/` cuối |
| `TEACHER_INVITE_CODE` | mã tự chọn; để trống thì không ai tự đăng ký Teacher được |

Kiểm tra: `https://<api>/api/health` trả `{"ok":true}`.

## 3. Web (Vercel)

Import repo, đặt **Root Directory** = `apps/web`.

| Biến | Giá trị |
|---|---|
| `API_URL` | `https://<api>` |
| `NEXT_PUBLIC_WS_URL` | `wss://<api>/ws` |
| `JWT_SECRET_WEB` | **giống hệt** `JWT_SECRET` của API |
| `NEXT_PUBLIC_TURN_URL`, `_USERNAME`, `_CREDENTIAL` | tuỳ chọn, cần khi video không kết nối giữa hai mạng |

## 4. Sau khi deploy

```bash
# chạy trên máy bạn, với MONGO_URI trỏ tới DB production trong .env
npm run db:seed
npm run db:make-admin -- email@cua-ban
```

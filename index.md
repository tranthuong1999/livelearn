# LiveLearn — Roadmap & Kiến trúc

Nền tảng **học trực tuyến + giao tiếp xã hội** tổng hợp toàn bộ kỹ năng trong CV
(Kyuun, Live Online Learning, E-Learning, Placement Test, Admin CMS, Kanban).

> Trạng thái: `[ ]` chưa làm · `[~]` đang làm · `[x]` xong

---

## 1. Tech stack

| Lớp | Công nghệ |
|---|---|
| Frontend | Next.js (App Router, Server Components), React, TypeScript, Tailwind CSS + SCSS Modules |
| State / Data | Zustand (client state), TanStack Query (server state), custom hooks |
| Form / i18n | React Hook Form + Zod, next-intl (ja/en) |
| Real-time | WebSocket (`ws`), OpenTok/Vonage Video (WebRTC), Firebase Cloud Messaging, PWA |
| Backend | Node.js + Express, REST API, JWT (access + refresh) |
| Database | MongoDB (lesson, tag, chat, test) · MySQL (user, kanban) |
| UI khác | React DnD, Recharts, Material UI (chỉ khu admin) |
| DevOps | GitHub Actions, Vercel, Docker Compose (basic) |

## 2. Cấu trúc thư mục (monorepo)

```
Task_Clone/
├── index.md                  # roadmap này
├── docker-compose.yml        # mongo + mysql
├── .github/workflows/ci.yml
├── packages/
│   └── shared/               # schema Zod, type, hằng số dùng chung FE/BE
└── apps/
    ├── web/                  # Next.js App Router
    │   ├── middleware.ts     # bảo vệ route theo auth/role
    │   ├── public/           # manifest.json, firebase-messaging-sw.js
    │   └── src/
    │       ├── app/
    │       │   ├── [locale]/
    │       │   │   ├── (auth)/        login, register
    │       │   │   ├── (app)/         layout có sidebar
    │       │   │   │   ├── chat/
    │       │   │   │   ├── calls/
    │       │   │   │   ├── profile/ · ranking/ · settings/
    │       │   │   │   ├── courses/ · learn/ · schedule/
    │       │   │   │   ├── classroom/[id]/   (live) · replay/[id]/
    │       │   │   │   ├── placement-test/
    │       │   │   │   ├── teacher/          dashboard giáo viên
    │       │   │   │   ├── admin/tags/       CMS gắn tag
    │       │   │   │   └── boards/[id]/      Kanban
    │       ├── features/     # mỗi module: components, hooks, store, api, types
    │       ├── components/ui # UI dùng chung
    │       ├── lib/          # http client, ws client, firebase, opentok adapter
    │       ├── stores/       # Zustand stores
    │       └── i18n/         # messages ja.json, en.json
    └── api/
        └── src/
            ├── modules/      # auth, users, chat, calls, courses, classes,
            │                 # tests, tags, boards, notifications
            ├── ws/           # WebSocket gateway
            ├── middlewares/  # auth JWT, role guard, error handler
            └── db/           # mongo + mysql connection
```

## 3. Module & tính năng (ánh xạ CV)

| # | Module | Tính năng chính | Kỹ năng CV thể hiện |
|---|---|---|---|
| M1 | Auth & phân quyền | Đăng ký/đăng nhập, JWT refresh, role admin/teacher/student, middleware route | JWT, Next middleware, RBAC |
| M2 | Chat real-time | WebSocket, unread counter, auto-reconnect + re-sync, infinite history, optimistic send + rollback, virtualized list | WebSocket, TanStack Query, virtualization |
| M3 | Video call 1-1 | OpenTok, trạng thái outgoing→ringing→connected→ended, xin quyền cam/mic, lịch sử cuộc gọi | OpenTok/WebRTC |
| M4 | Social | Profile, ranking, cài đặt tài khoản | Server/Client Components |
| M5 | Lớp livestream | Phát cam + share màn hình, chọn thiết bị, mute, chỉ số mạng; chat/Q&A/reaction; pin câu hỏi, mute/kick; store waiting→live→reconnecting→ended; replay lưu tiến độ | WebRTC, Zustand, WebSocket |
| M6 | LMS | Catalog, chi tiết khóa, enroll, dashboard học viên + biểu đồ, lịch lớp, push nhắc lịch | Next.js, Recharts, FCM |
| M7 | Teacher dashboard | Tạo lớp, lên lịch livestream, giao bài, chấm điểm, form nhiều bước | RHF + Zod, RBAC |
| M8 | Placement Test | Trắc nghiệm / điền chỗ trống / nghe audio, countdown, autosave, điểm theo kỹ năng, lộ trình cá nhân hóa | Form phức tạp, responsive |
| M9 | Admin CMS tag | Tag theo kỹ năng/chủ đề/độ khó, gắn tag hàng loạt, lọc nhiều điều kiện, phân trang | Full-stack, Node API |
| M10 | Kanban | Board/column/card kéo thả, optimistic update, memo hóa, quyền thành viên | React DnD, perf |
| M11 | PWA & Notification | Cài PWA, FCM + service worker, analytics events (mock Adjust) | PWA, FCM |
| M12 | i18n | ja/en cho UI + định dạng ngày | i18n |

## 4. Roadmap

### Phase 0 — Nền tảng
- [x] Khởi tạo monorepo (pnpm workspaces), TypeScript, ESLint, Prettier
- [x] `docker-compose.yml` (MongoDB)
- [x] Auth lưu bằng Mongoose (`users`, `refreshtokens`). MySQL tạm hoãn, DDL giữ ở `docs/mysql-schema.deferred.sql`
- [x] `apps/web`: Next.js App Router, Tailwind, SCSS Modules, nested layouts, route groups
- [x] `apps/api`: Express, kết nối DB, error handler, validate bằng Zod
- [x] `packages/shared`: schema + type dùng chung
- [x] next-intl (ja/en) + language switcher (M12)
- [x] M1 Auth: register/login/refresh, middleware Next, role guard
- [x] CI GitHub Actions (lint + typecheck + test)

> Ghi chú: **quyết định dùng Mongoose/MongoDB trước, chưa dùng MySQL** (mục 5.1 sẽ chuyển thành Mongoose model khi tới module tương ứng). Dùng npm workspaces, Node 20, Tailwind pin `~4.1`, MongoDB 6.0 (8.x không chạy trên macOS 12). CI mới viết, chưa chạy trên GitHub.

**Xong khi:** đăng nhập được, route theo role, đổi ngôn ngữ, CI xanh.

### Phase 1 — Học tập cốt lõi
- [x] M6 LMS: catalog, chi tiết, enroll, dashboard học viên + chart, lịch lớp
- [x] M7 Form nhiều bước (RHF + Zod) — tạo khóa/lớp
- [x] M8 Placement Test: các dạng câu hỏi, countdown, autosave, kết quả + lộ trình
- [x] M4 Profile, ranking, settings

> Ghi chú: toàn bộ lưu bằng MongoDB (Mongoose). Câu nghe dùng giọng đọc của trình duyệt thay cho file audio. Form nhiều bước hiện dùng để tạo khóa học + lớp đầu tiên; sửa/xóa khóa học chưa có.

**Xong khi:** học viên làm test → nhận lộ trình → đăng ký khóa → xem tiến độ.

### Phase 2 — Real-time
- [x] WebSocket gateway + client (reconnect, re-sync)
- [x] M2 Chat đầy đủ (unread, infinite, optimistic, virtualized)
- [~] Video: đang dùng WebRTC P2P trực tiếp (`apps/web/src/lib/rtc.ts`); chưa tích hợp OpenTok (cần API key)
- [x] M3 Video call 1-1 + lịch sử cuộc gọi
- [x] M5 Lớp livestream + chat/Q&A/reaction + moderation + replay
- [ ] M11 FCM + service worker, nhắc lịch lớp (cần Firebase project). Hiện mới có thông báo trong app khi lớp bắt đầu live

> Ghi chú: lớp livestream là mesh (giáo viên gửi một luồng cho mỗi học viên), hợp demo nhóm nhỏ. Trang replay phát URL video giáo viên dán vào; app chưa tự ghi hình. Mạng chặt (NAT đối xứng) cần TURN server.

**Xong khi:** 2 tab/2 user chat, gọi, vào lớp live, nhận push.

### Phase 3 — Admin & công cụ
- [x] M9 CMS tag (bulk tag, multi-filter, pagination)
- [x] M7 Teacher dashboard: lên lịch live, giao bài, chấm điểm
- [x] M10 Kanban kéo thả + API + quyền

> Ghi chú: bài tập gắn với **khóa học** (khác ERD 5.1 gắn với lớp). Tag, bài tập, Kanban đều lưu MongoDB. CMS dùng Material UI, Kanban dùng React DnD. Tài khoản admin tạo bằng `npm run db:make-admin -- email`.

### Phase 4 — Hoàn thiện
- [x] PWA manifest + icon + install prompt + trang offline, analytics events
- [x] Tối ưu: dynamic import (chart, chat, dialog), memo, code splitting theo route, lazy media
- [x] Test (unit + tích hợp + e2e trình duyệt `npm run e2e`), giao diện mobile, a11y cơ bản
- [x] Bảo mật khi deploy: mã mời Teacher, giới hạn đăng nhập sai, security headers
- [x] README + sơ đồ kiến trúc + hướng dẫn deploy (`docs/DEPLOY.md`)
- [ ] Deploy thật (cần tài khoản Vercel/Render)

> Ghi chú: chưa dùng next/image vì app chưa có ảnh nội dung. A11y mới ở mức cơ bản (nhãn, skip link, aria-current), chưa audit bằng công cụ.

### Còn chờ key
- [ ] OpenTok/Vonage thay cho WebRTC P2P
- [ ] FCM push notification + nhắc lịch lớp

## 5. Thiết kế cơ sở dữ liệu (ERD)

**Nguyên tắc chia DB**
- **MySQL**: dữ liệu quan hệ chặt, cần ràng buộc khóa ngoại (user, lớp học, đăng ký, bài tập, cuộc gọi, Kanban).
- **MongoDB**: dữ liệu dạng document, khối lượng lớn hoặc schema linh hoạt (nội dung khóa học, tag, bài test, chat, thông báo).
- Liên kết chéo giữa hai DB dùng ID dạng chuỗi (`user_id` là số MySQL, `*_id` của Mongo là ObjectId dạng chuỗi). Không có FK vật lý giữa hai DB, API kiểm tra ở tầng service.
- Ranking = sắp xếp theo `users.points`, không cần bảng riêng.

### 5.1 MySQL — Identity, lớp học, Kanban

```mermaid
erDiagram
    users ||--o{ refresh_tokens : has
    users ||--o{ classes : teaches
    users ||--o{ course_enrollments : enrolls
    users ||--o{ class_attendees : joins
    users ||--o{ submissions : submits
    users ||--o{ call_logs : calls
    users ||--o{ boards : owns
    users ||--o{ board_members : member_of
    classes ||--o{ class_attendees : has
    classes ||--o{ assignments : has
    classes ||--o{ replay_progress : tracked_by
    assignments ||--o{ submissions : receives
    users ||--o{ replay_progress : watches
    boards ||--o{ board_members : has
    boards ||--o{ board_columns : has
    board_columns ||--o{ cards : has
    users ||--o{ cards : assigned_to

    users {
        bigint id PK
        varchar email UK
        varchar password_hash
        varchar display_name
        varchar avatar_url
        enum role "admin|teacher|student"
        enum locale "ja|en"
        int points
        datetime created_at
    }
    refresh_tokens {
        bigint id PK
        bigint user_id FK
        varchar token_hash
        datetime expires_at
        datetime revoked_at
    }
    course_enrollments {
        bigint id PK
        bigint user_id FK
        varchar course_id "Mongo courses._id"
        tinyint progress_pct
        datetime enrolled_at
    }
    classes {
        bigint id PK
        bigint teacher_id FK
        varchar course_id "Mongo, nullable"
        varchar title
        text description
        datetime scheduled_at
        int duration_min
        enum status "scheduled|live|ended"
        varchar video_session_id
        varchar recording_url
    }
    class_attendees {
        bigint class_id PK,FK
        bigint user_id PK,FK
        datetime joined_at
        datetime left_at
    }
    replay_progress {
        bigint user_id PK,FK
        bigint class_id PK,FK
        int position_sec
        datetime updated_at
    }
    assignments {
        bigint id PK
        bigint class_id FK
        varchar title
        text description
        datetime due_at
        int max_score
    }
    submissions {
        bigint id PK
        bigint assignment_id FK
        bigint student_id FK
        text content
        int score
        text feedback
        datetime submitted_at
        datetime graded_at
    }
    call_logs {
        bigint id PK
        bigint caller_id FK
        bigint callee_id FK
        enum status "ringing|connected|ended|missed|rejected"
        datetime started_at
        datetime ended_at
        int duration_sec
    }
    boards {
        bigint id PK
        bigint owner_id FK
        varchar title
        datetime created_at
    }
    board_members {
        bigint board_id PK,FK
        bigint user_id PK,FK
        enum role "owner|editor|viewer"
    }
    board_columns {
        bigint id PK
        bigint board_id FK
        varchar title
        double position
    }
    cards {
        bigint id PK
        bigint column_id FK
        bigint assignee_id FK
        varchar title
        text description
        double position
        datetime due_at
    }
```

Ghi chú:
- `position` kiểu `double` để kéo thả chỉ cập nhật một dòng (lấy trung bình hai vị trí lân cận), tránh đánh số lại cả cột.
- Index cần có: `users(email)`, `classes(scheduled_at, status)`, `cards(column_id, position)`, `call_logs(caller_id, started_at)`, `call_logs(callee_id, started_at)`.

### 5.2 MongoDB — Nội dung, tag, test

```mermaid
erDiagram
    tags ||--o{ lessons : tagged
    tags ||--o{ courses : tagged
    courses ||--o{ lessons : contains
    lessons ||--o{ lesson_progress : tracked_by
    placement_tests ||--o{ test_attempts : taken_in
    test_attempts ||--o| learning_paths : generates
    learning_paths }o--o{ lessons : recommends

    tags {
        ObjectId _id PK
        string name
        string slug UK
        enum category "skill|topic|difficulty"
    }
    courses {
        ObjectId _id PK
        int teacher_id "MySQL users.id"
        string title
        string description
        enum level "beginner|intermediate|advanced"
        ObjectId[] tag_ids
        ObjectId[] lesson_ids "ordered"
        bool published
    }
    lessons {
        ObjectId _id PK
        ObjectId course_id FK
        string title
        enum type "video|reading|quiz"
        string media_url
        enum skill "grammar|vocabulary|listening|reading"
        enum difficulty "easy|medium|hard"
        ObjectId[] tag_ids
        int order
    }
    lesson_progress {
        ObjectId _id PK
        int user_id "MySQL"
        ObjectId lesson_id FK
        bool completed
        int quiz_score
        date updated_at
    }
    placement_tests {
        ObjectId _id PK
        string title
        int duration_sec
        object[] questions "embedded"
    }
    test_attempts {
        ObjectId _id PK
        int user_id "MySQL"
        ObjectId test_id FK
        object[] answers "autosave"
        object score_by_skill
        int total_score
        enum status "in_progress|submitted"
        date started_at
        date submitted_at
    }
    learning_paths {
        ObjectId _id PK
        int user_id "MySQL"
        ObjectId attempt_id FK
        object[] items "lesson_id, skill, status"
    }
```

`placement_tests.questions[]` nhúng trực tiếp (câu hỏi luôn đọc cùng bài test):
`{ id, type: mcq|fill_blank|listening, prompt, audio_url?, options?, answer, skill, points }`.

Index cần có: `tags(slug)` unique, `lessons(tag_ids, skill, difficulty)` (multikey, cho lọc nhiều điều kiện ở CMS), `lesson_progress(user_id, lesson_id)` unique, `test_attempts(user_id, test_id, status)`.

### 5.3 MongoDB — Chat, real-time, thông báo

```mermaid
erDiagram
    conversations ||--o{ messages : has
    conversations ||--o{ conversation_reads : tracked_by
    class_messages }o--|| classes_mysql : in_class
    device_tokens }o--|| users_mysql : of
    notifications }o--|| users_mysql : to

    conversations {
        ObjectId _id PK
        enum type "direct|group"
        int[] member_ids "MySQL users.id"
        object last_message "snapshot"
        date updated_at
    }
    messages {
        ObjectId _id PK
        ObjectId conversation_id FK
        int sender_id
        string client_id "chống gửi trùng, optimistic"
        string text
        date created_at
    }
    conversation_reads {
        ObjectId _id PK
        ObjectId conversation_id FK
        int user_id
        ObjectId last_read_message_id
        int unread_count
    }
    class_messages {
        ObjectId _id PK
        int class_id "MySQL classes.id"
        int user_id
        enum kind "chat|question|reaction"
        string text
        bool pinned
        date created_at
    }
    device_tokens {
        ObjectId _id PK
        int user_id
        string fcm_token UK
        enum platform "web"
        date updated_at
    }
    notifications {
        ObjectId _id PK
        int user_id
        enum type "message|class_reminder|assignment|call"
        object payload
        date read_at
        date created_at
    }
```

Index cần có: `messages(conversation_id, _id desc)` (infinite query theo cursor), `messages(conversation_id, client_id)` unique (chống trùng khi retry/re-sync), `conversations(member_ids, updated_at)`, `class_messages(class_id, created_at)`, `notifications(user_id, read_at)`, `device_tokens(fcm_token)` unique.

### 5.4 Luồng dữ liệu quan trọng

| Luồng | Cách thực hiện |
|---|---|
| Re-sync chat sau mất mạng | Client gửi `lastMessageId` đã có, server trả các message mới hơn; trùng được loại bằng `client_id` |
| Gửi tin optimistic | Client tạo `client_id` → hiển thị ngay → server ack → thay bằng bản ghi thật, lỗi thì rollback |
| Unread counter | Tăng `conversation_reads.unread_count` khi có tin mới, về 0 khi đọc |
| Placement test autosave | `test_attempts.answers` cập nhật theo từng câu, vào lại thì resume bằng `status=in_progress` |
| Kéo thả Kanban | Cập nhật `cards.column_id` + `position` của đúng một card |
| Replay resume | Upsert `replay_progress(user_id, class_id)` mỗi vài giây |

## 6. Quyết định cần chốt

| Câu hỏi | Mặc định đề xuất |
|---|---|
| Video provider | OpenTok qua adapter, có **mock provider** để chạy khi chưa có key |
| FCM | Viết code đầy đủ, key đặt trong `.env` (cần Firebase project của bạn) |
| Database | MongoDB + MySQL qua Docker Compose như CV |
| Phạm vi | Làm tuần tự theo phase, mỗi phase chạy được trước khi sang phase sau |

## 7. Biến môi trường dự kiến

```
# apps/api
MONGO_URI= · MYSQL_URL= · JWT_SECRET= · JWT_REFRESH_SECRET=
# apps/web
NEXT_PUBLIC_API_URL= · NEXT_PUBLIC_WS_URL=
NEXT_PUBLIC_OPENTOK_API_KEY= · OPENTOK_API_SECRET=
NEXT_PUBLIC_FIREBASE_* (apiKey, projectId, messagingSenderId, appId, vapidKey)
```

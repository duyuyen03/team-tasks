# Team Tasks — app quản lý công việc của team

Next.js 15 + Supabase (Postgres, đăng nhập, realtime). Mọi quyền truy cập được **chặn ngay trong database** bằng Row Level Security, nên kể cả khi ai đó gọi API trực tiếp cũng không xem được task của người khác.

## Tính năng

- **3 loại trang:** Bảng công việc (dạng **Bảng kiểu Notion** với cột tự thêm, hoặc Kanban kéo thả), Tài liệu (Markdown), Báo cáo tiến độ (tự tổng hợp từ các bảng).
- **Phân quyền theo vai trò:**
  - **Admin**: thấy mọi trang, quản lý tài khoản và vai trò.
  - **Quản lý**: được tạo trang mới.
  - **Nhân viên**: chỉ thấy trang được chia sẻ.
- **Phân quyền theo từng trang** (nút *Chia sẻ*):
  - **Quản lý trang**: sửa trang, thấy mọi task, giao việc cho người khác.
  - **Thành viên**: chỉ thấy task giao cho mình. Có thể tự tạo task cho mình, cập nhật trạng thái và mô tả.
  - Tuỳ chọn *“Cho thành viên xem task của cả nhóm”* dành cho bảng chung.
- **Việc của tôi**: gom mọi task đang mở của bạn trên tất cả các trang, chia theo trễ hạn / hôm nay / sắp tới.
- Báo cáo tự lọc theo quyền: quản lý thấy số liệu cả team, nhân viên chỉ thấy số liệu của mình.
- Cập nhật realtime khi người khác sửa task.

## Cài đặt (khoảng 15 phút)

### 1. Tạo project Supabase
1. Vào https://supabase.com và tạo project mới (gói Free đủ dùng cho team nhỏ).
2. Mở **SQL Editor**, dán toàn bộ nội dung `supabase/schema.sql` rồi bấm **Run**.
3. Vào **Authentication → Sign In / Providers** và **tắt** “Allow new users to sign up”. Như vậy chỉ admin mới tạo được tài khoản.
4. Vào **Authentication → Users → Add user → Create new user** để tạo tài khoản của bạn (nhớ tick *Auto Confirm User*). **Người dùng đầu tiên sẽ tự động là Admin.**

### 2. Chạy app trên máy
```bash
npm install
cp .env.example .env.local   # điền 3 khoá ở Supabase > Project Settings > API
npm run dev                  # mở http://localhost:3000
```

### 3. Đưa lên mạng (Vercel, miễn phí)
1. Đẩy code lên GitHub.
2. Vào https://vercel.com, chọn **Import** repo đó.
3. Thêm 3 biến môi trường như trong `.env.local`.
4. Bấm Deploy. Có thể gắn domain riêng trong phần Settings → Domains.

> `SUPABASE_SERVICE_ROLE_KEY` chỉ dùng ở server (route `/api/users`) để admin tạo tài khoản. Không đặt tiền tố `NEXT_PUBLIC_` cho khoá này.

## Bảng kiểu Notion
- Trong trang công việc, chọn **▦ Bảng**. Mỗi ô sửa trực tiếp, lưu khi rời ô hoặc nhấn Enter.
- Người quản lý trang bấm **＋** ở cuối hàng tiêu đề để thêm cột: Văn bản, Số, Chọn một, Chọn nhiều, Ngày, Checkbox, Người, Link.
- Di chuột lên tiêu đề cột và bấm **⋯** để đổi tên, sửa lựa chọn hoặc xoá cột. Bấm tên cột để sắp xếp.
- Nhân viên điền được các cột tuỳ chỉnh trên task của chính mình, nhưng không thêm/xoá cột được.

### Cập nhật database cho tính năng bảng (project tạo trước bản này)
Chạy `supabase/migrations/002_table_columns.sql` một lần trong Supabase > SQL Editor. Project mới chạy `schema.sql` thì đã có sẵn.

## Sử dụng
1. Đăng nhập bằng tài khoản admin → **Thành viên & vai trò** → *Thêm thành viên* (email, mật khẩu tạm, vai trò).
2. Admin hoặc quản lý bấm **Tạo trang mới**, chọn loại trang.
3. Trong trang, bấm **Chia sẻ** để thêm người và chọn *Thành viên* hoặc *Quản lý trang*.
4. Nhân viên đổi mật khẩu trong mục **Tài khoản**.

## Chuyển dữ liệu từ Notion
Export database Notion ra CSV (*••• → Export → Markdown & CSV*). Sau đó import vào bảng `tasks` bằng Supabase **Table Editor → Insert → Import CSV**. Các cột cần khớp:

- `title`
- `status` (một trong `todo` / `in_progress` / `review` / `done`)
- `priority` (một trong `low` / `medium` / `high` / `urgent`)
- `due_date` (dạng YYYY-MM-DD)
- `page_id` (id của trang đích)
- `assignee_id` (id trong bảng `profiles`)

Trang tài liệu: copy nội dung Markdown export từ Notion và dán vào trang Tài liệu.

## Cấu trúc
```
supabase/schema.sql        bảng, hàm kiểm tra quyền, trigger, RLS
supabase/tests/            kịch bản kiểm thử phân quyền (chạy trên Postgres thường)
middleware.ts              bắt buộc đăng nhập
app/(app)/page.tsx         Việc của tôi
app/(app)/p/[id]/          trang (task / tài liệu / báo cáo)
app/(app)/admin/           quản lý thành viên
app/api/users/route.ts     tạo / xoá tài khoản (chỉ admin)
components/                TaskBoard, TaskEditor, DocPage, ReportPage, ShareDialog, Sidebar
lib/types.ts               kiểu dữ liệu, nhãn tiếng Việt, múi giờ
```

## Tuỳ chỉnh nhanh
- **Đổi tên trạng thái hoặc độ ưu tiên:** sửa `STATUSES` / `PRIORITIES` trong `lib/types.ts`. Nếu thêm giá trị mới, cập nhật cả `check (...)` trong `schema.sql`.
- **Múi giờ tính hạn chót:** biến `NEXT_PUBLIC_TZ` (mặc định `Asia/Ho_Chi_Minh`).
- **Màu chủ đạo:** `accent` trong `tailwind.config.ts`.

## Kiểm thử phân quyền
`supabase/tests/` giả lập lớp auth của Supabase trên Postgres thường và chạy các kịch bản sau:

- Nhân viên chỉ thấy task của mình.
- Nhân viên không giao được việc cho người khác.
- Nhân viên không tự nâng quyền được.
- Người ngoài trang không thấy gì.
- Khách chưa đăng nhập bị từ chối.

Cách chạy:
```bash
createdb t && psql -d t -f supabase/tests/mock_auth.sql \
  && psql -d t -f supabase/schema.sql && psql -d t -f supabase/tests/test_rls.sql
```

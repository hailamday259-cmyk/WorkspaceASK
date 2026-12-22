# Đưa app lên Cloudflare Pages

Chừng 15 phút. Anh làm phần bấm nút; em đã dựng sẵn cấu hình.

## 1. Lấy anon key của Supabase

Vào https://supabase.com/dashboard → dự án → **Settings → API Keys**.
Chép **anon / public key** (bắt đầu bằng `eyJ`).

**Không** chép `service_role`. Khoá đó bỏ qua toàn bộ RLS — ai có nó là đọc
sửa xoá được mọi dữ liệu của mọi người, kể cả qua trình duyệt.

Anon key thì nằm trong bundle trình duyệt là **bình thường và an toàn**: nó
không cho thêm quyền gì, RLS mới là thứ chặn truy cập.

## 2. Chạy migration lên Supabase thật

```bash
supabase link --project-ref hqrglhgilnhfjtytquav
```

```bash
supabase db push
```

Chạy 5 file trong `supabase/migrations/` theo thứ tự. **Đừng chạy
`supabase/tests/shim_auth.sql`** — file đó chỉ dành cho máy chạy thử, đưa lên
Supabase thật là hỏng phần xác thực.

## 3. Nối Cloudflare với GitHub

Vào https://dash.cloudflare.com → **Workers & Pages → Create → Pages →
Connect to Git** → chọn repo `hailamday259-cmyk/WorkspaceASK`.

Cấu hình build:

| Mục | Giá trị |
|---|---|
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Production branch | `claude/charming-feynman-xot737` |

## 4. Khai hai biến môi trường

Vẫn ở màn đó, mục **Environment variables**, thêm:

```
VITE_SUPABASE_URL = https://hqrglhgilnhfjtytquav.supabase.co
VITE_SUPABASE_ANON_KEY = eyJ... (anon key ở bước 1)
```

**Quan trọng:** hai biến này được đọc **lúc build**, không phải lúc chạy. Sửa
chúng xong phải **Retry deployment** thì mới có tác dụng. Thiếu chúng thì app
vẫn deploy được nhưng chạy ở chế độ demo với dữ liệu mẫu.

Bấm **Save and Deploy**. Xong, anh có một địa chỉ dạng
`workspaceask.pages.dev`.

## 5. Khai địa chỉ đó với Supabase

Vào Supabase → **Authentication → URL Configuration**:

- **Site URL**: `https://workspaceask.pages.dev`
- **Redirect URLs**: thêm `https://workspaceask.pages.dev/**`

Bỏ bước này thì đăng nhập xong bị đá về `localhost`.

## 6. Tạo tài khoản cho người thật

Supabase → **Authentication → Users → Add user**, nhập email và mật khẩu.
Rồi vào **Table Editor → nguoi**, thêm một dòng cho mỗi người, lấy `id` bằng
đúng `id` của user vừa tạo, và đặt `vai_tro` là một trong bốn:
`quan_tri`, `quan_ly`, `nhan_vien`, `chi_xem`.

**Không có dòng trong bảng `nguoi` thì đăng nhập được nhưng không thấy gì** —
RLS lọc theo vai trò, mà không có dòng thì không có vai trò.

## 7. Dữ liệu còn thiếu

| Bảng | Vì sao cần |
|---|---|
| `dinh_muc_viec` | agent tra số giờ của từng loại việc; thiếu thì nó hỏi lại thay vì đoán |
| `nguoi.quy_gio_ngay` | quỹ giờ mỗi ngày; mặc định 6.0, sửa cho đúng từng người |
| `ngay_nghi` | lễ tết; `nguoi_id` để trống nghĩa là cả công ty nghỉ |

Bộ xếp lịch chạy được khi thiếu, nhưng kết quả chỉ đúng bằng dữ liệu đưa vào.

---

## Cấu hình đã dựng sẵn

`npm run build` tự sinh `dist/_headers` và `dist/_redirects`.

**`_headers`** đặt CSP, HSTS, `nosniff`, chặn nhúng iframe, và tắt sẵn camera /
micro / định vị. CSP **sinh từ `VITE_SUPABASE_URL` lúc build**, nên đổi dự án
Supabase là CSP đổi theo. Viết tay thì đổi dự án sẽ bị CSP chặn mất app, mà lỗi
đó chỉ hiện trong console nên rất dễ mất cả buổi để tìm.

Cache: file trong `assets/` có băm nội dung nên cache vĩnh viễn; `/` và
`/index.html` thì `no-cache`, nếu không người dùng vẫn mở bản cũ sau khi deploy.

**`_redirects`** trả `index.html` cho mọi đường dẫn. App dùng hash routing
(`#/gantt`) nên thực ra ít cần, nhưng để phòng ai gõ tay một đường dẫn lạ.

## Đã kiểm trên chính bản production

Em dựng một máy chủ đọc `dist/_headers` và áp đúng như Cloudflare, rồi chạy
thử trên đó:

- CSP **không chặn nhầm** gì: đăng nhập, đọc ghi Supabase, chat, Gantt đều chạy
- 16 màn, không màn nào trống bất thường, 0 lỗi console
- F5 ở màn sâu vẫn đúng màn; đường dẫn lạ trả 200 và vào app
- 390px không tràn ngang
- Một lỗi tìm được nhờ test: quy tắc `no-cache` viết cho `/index.html` không
  khớp khi người dùng vào `/`. Đã thêm cả hai.

## Kích thước tải về

| Chunk | gzip | đổi khi nào |
|---|---|---|
| `vendor` (React) | 69 KB | gần như không bao giờ |
| `supabase` | 61 KB | gần như không bao giờ |
| `index` (app) | 51 KB | mỗi lần sửa giao diện |
| CSS | 9 KB | |

Tách ra để mỗi lần sửa một dòng giao diện, cả phòng chỉ tải lại 51 KB thay vì
180 KB.

## Tên miền riêng

Cloudflare Pages → dự án → **Custom domains → Set up a domain**. Nếu tên miền
đã nằm trong Cloudflare thì DNS tự khai, SSL tự cấp. Nhớ **quay lại bước 5**
thay địa chỉ mới vào Supabase.

## Khoá API của agent

Khoá Claude/OpenAI **không** khai ở Cloudflare — nó phải nằm ở Supabase, xem
`supabase/functions/README.md`. Khai ở Cloudflare là khoá vào bundle trình
duyệt, ai cũng đọc được.

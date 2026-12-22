# Đưa app lên Cloudflare Pages

Chừng 15 phút. Anh làm phần bấm nút; em đã dựng sẵn cấu hình.

## 1. Lấy publishable key của Supabase

Vào https://supabase.com/dashboard → dự án → **Settings → API Keys**.

Màn đó có **hai** loại khoá. Chép đúng loại trên:

| Khoá | Dạng | Dùng ở đâu |
|---|---|---|
| **Publishable key** | `sb_publishable_...` | **cái này** — khai vào Cloudflare |
| Secret key | `sb_secret_...` | chỉ máy chủ; **không bao giờ** vào Cloudflare |

Publishable key nằm trong bundle trình duyệt là **bình thường và an toàn**:
chính Supabase ghi "can be safely shared publicly". Nó không cho thêm quyền gì
— Row Level Security mới là thứ chặn truy cập, và em đã viết RLS cho cả 15
bảng.

Secret key thì **bỏ qua toàn bộ RLS**. Ai có nó là đọc sửa xoá được mọi dữ
liệu của mọi người. Nó chỉ dùng ở máy chủ, và app này không cần nó.

> Nếu dự án anh còn hiện khoá cũ (`anon` / `service_role` dạng `eyJ...`), chúng
> vẫn chạy được đến đầu 2027. Nhưng đã có khoá mới thì dùng khoá mới.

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

## 4. Khai biến môi trường

Vẫn ở màn đó, mục **Environment variables**. Toàn bộ danh sách, không thiếu
không thừa — em soát từ code bằng `grep import.meta.env src/`:

| Tên biến | Giá trị | Bắt buộc |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://hqrglhgilnhfjtytquav.supabase.co` | có |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` (bước 1) | có |

**Chỉ hai biến này.** App không đọc biến nào khác.

App cũng nhận tên cũ `VITE_SUPABASE_ANON_KEY` nếu dự án anh còn dùng khoá
`eyJ...`. Khai một trong hai, không cần cả hai.

Thiếu chúng, app vẫn deploy và vẫn mở được, nhưng chạy ở **chế độ demo**: dữ
liệu mẫu, không đăng nhập, không gọi mạng. Build sẽ in cảnh báo
`! VITE_SUPABASE_URL trống` trong log — nhìn log là biết ngay.

### Ba điều dễ sập

**Hai biến này đọc lúc BUILD, không phải lúc chạy.** Vite nhét thẳng giá trị
vào file JS. Sửa biến xong phải vào **Deployments → Retry deployment**, chứ
bấm reload trình duyệt không ăn thua.

**Nhớ khai cho cả Production và Preview.** Cloudflare tách hai môi trường. Khai
mỗi Production thì nhánh preview build ra bản demo, rất dễ tưởng là app hỏng.

**Node phiên bản.** Vite 7 đòi Node ≥ 20.19. Em đã ghim sẵn file `.node-version`
(`22`) trong repo nên Cloudflare tự dùng đúng. Nếu build vẫn báo lỗi kiểu
`Unsupported engine` hay cú pháp lạ, khai thêm:

| Tên biến | Giá trị |
|---|---|
| `NODE_VERSION` | `22` |

### Không khai ở Cloudflare

| Biến | Khai ở đâu |
|---|---|
| `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` | Supabase secret (`./supabase/dat-khoa.sh`) |
| `ANTHROPIC_MODEL` / `OPENAI_MODEL` | Supabase secret |
| `NHA_CUNG_CAP` | Supabase secret |
| `CORS_ORIGIN` | Supabase secret — xem bước 8 |
| Secret key (`sb_secret_...`) | **không khai ở đâu cả** trong app |

Khoá API khai ở Cloudflare là nó vào bundle trình duyệt, ai mở DevTools cũng
đọc được và tiêu tiền của anh. Nó phải nằm ở Supabase, nơi chỉ máy chủ đọc.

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

## 8. Siết CORS của Edge Function (sau khi có địa chỉ)

Mặc định Edge Function nhận yêu cầu từ mọi nơi (`*`). Có địa chỉ thật rồi thì
siết lại, để trang khác không gọi được hàm bằng phiên đăng nhập của nhân viên:

```bash
supabase secrets set CORS_ORIGIN=https://workspaceask.pages.dev
```

```bash
supabase functions deploy agent
supabase functions deploy lam-viec
```

Đổi sang tên miền riêng thì nhớ chạy lại hai lệnh này.

---

## Cấu hình đã dựng sẵn

`npm run build` tự sinh `dist/_headers` và `dist/_redirects`.

**`_headers`** đặt CSP, HSTS, `nosniff`, chặn nhúng iframe, và tắt sẵn camera /
micro / định vị. CSP **sinh từ `VITE_SUPABASE_URL` lúc build**, nên đổi dự án
Supabase là CSP đổi theo. Viết tay thì đổi dự án sẽ bị CSP chặn mất app, mà lỗi
đó chỉ hiện trong console nên rất dễ mất cả buổi để tìm.

Cache: file trong `assets/` có băm nội dung nên cache vĩnh viễn; `/` và
`/index.html` thì `no-cache`, nếu không người dùng vẫn mở bản cũ sau khi deploy.

**Không có `_redirects`.** Luật SPA quen thuộc `/* → /index.html 200` chạy
được trên Cloudflare Pages đời cũ nhưng **Workers Assets từ chối thẳng**:
chính `/index.html` cũng khớp `/*` nên nó coi là vòng lặp vô hạn và **chặn cả
lần deploy** (code 100324).

App này dùng hash routing (`#/gantt`), nên thực ra không cần luật đó. Em đã
kiểm: trình duyệt không gửi phần sau dấu `#` lên máy chủ, máy chủ chỉ nhận
đúng `/` và `/assets/*`. Mở thẳng `#/gantt` không tạo yêu cầu HTTP nào, F5 ở
màn sâu vẫn đúng màn.

Gõ nhầm một đường dẫn không có thật thì trả 404. Chấp nhận được, vì hash
routing không bao giờ sinh ra đường dẫn như vậy. Nếu sau này đổi sang path
routing, cách đúng là đặt `not_found_handling: "single-page-application"`
trong `wrangler.jsonc`, **không phải** quay lại `_redirects`.

## Đã kiểm trên chính bản production

Em dựng một máy chủ đọc `dist/_headers` và áp đúng như Cloudflare, rồi chạy
thử trên đó, với cả hai tên biến (mới lẫn cũ):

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

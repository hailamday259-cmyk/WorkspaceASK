# ASK Group Workspace — SEODO Workflow

Bản dựng hoàn thiện của prototype SEODO Workflow: React 19 + TypeScript + Vite 7 + Tailwind v4.
20 màn hình, sidebar điều hướng, dark mode, deep link, không có backend.

## Chạy

```bash
npm install
```

Chép `.env.example` thành `.env.local` rồi điền `VITE_SUPABASE_PUBLISHABLE_KEY`
(lấy ở Supabase → Project Settings → API).

Thiếu hai biến đó, app vẫn chạy nhưng ở **chế độ demo**: dữ liệu mẫu,
không đăng nhập, không gọi mạng.

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm run typecheck
```

## Deep link

Mỗi trang có địa chỉ riêng dạng `#/<id>` — chia sẻ link được, F5 không mất trang,
nút Back/Forward của trình duyệt chạy đúng.

| Trang | Link |
|---|---|
| Trang chủ | `#/trang-chu` |
| Chat | `#/chat` · `#/chat-495` |
| Việc của tôi | `#/viec-cua-toi` |
| Danh sách dự án | `#/du-an` |
| Bảng việc / Kế hoạch | `#/bang-viec` · `#/ke-hoach` |
| Phòng làm việc | `#/phong-lam-viec` |
| Hồ sơ dự án | `#/ho-so-du-an` |
| Quản trị mục tiêu | `#/quan-tri-muc-tieu` |
| Báo cáo toàn công ty | `#/bao-cao` |
| La bàn công ty | `#/la-ban` |
| Lộ trình setup | `#/lo-trinh-setup` |
| Agent & Skill | `#/agent` |
| Kho skill | `#/kho-skill` |
| Tự động | `#/tu-dong` |
| Dạy skill | `#/day-skill` |
| Máy agent & tài khoản AI | `#/may-agent` |
| Hướng dẫn | `#/huong-dan` |
| Kaizen | `#/kaizen` |

## Cấu trúc

```
src/
  App.tsx                  bọc ngoài
  main.tsx                 điểm vào
  index.css                Tailwind v4 + bảng màu ASK + biến thể dark theo class
  components/generated/
    SeodoWorkflowApp.tsx   shell: sidebar, topbar, router theo state + hash
    seodoUi.tsx            icon SVG tự vẽ + primitives
    seodoNav.ts            điều hướng, dữ liệu chat, dữ liệu dashboard
    seodoData.ts           dự án, việc, KPI, agent, skill, La bàn, hướng dẫn
    SeodoViewsCore.tsx     Trang chủ, Chat, Việc của tôi
    SeodoViewsProject.tsx  Dự án, Kế hoạch, Phòng làm việc, KPI, Báo cáo
    SeodoViewsKnowledge.tsx Agent, Skill, Tự động, La bàn, Setup, Hướng dẫn, Kaizen
    SeodoViewAgentChat.tsx màn chat agent
    SeodoViewDashboard.tsx quản trị mục tiêu
```

Không dependency UI ngoài `react`. Icon vẽ bằng SVG inline.

## Bảng màu ASK

| Token | Mã | Vai trò |
|---|---|---|
| `ask-600` | `#0047A1` | Màu chủ đạo — nút chính, nav đang chọn, link, focus |
| `gold-400/600` | `#FEC400` / `#FD9800` | Nhấn — việc đang chờ, cần chú ý |
| `ember-500` | `#E02318` | Rủi ro — quá hạn, chưa đạt, lỗi |
| `aqua-500` | `#0A93B8` | AI đang chạy |
| `emerald-*` | Tailwind | Đạt / vượt mục tiêu |

## Hai chế độ chạy

| | Chế độ demo | Nối Supabase |
|---|---|---|
| Điều kiện | thiếu biến môi trường | có `VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` |
| Đăng nhập | không | có, bằng email công ty |
| Dữ liệu | mẫu, trong `seodoData.ts` | thật, từ Postgres qua RLS |
| Ghi | mất khi tải lại | ghi vào DB, có nhật ký |

## Đã nối dữ liệu thật

| Màn hình | Nguồn |
|---|---|
| Việc của tôi | bảng `viec`, lọc theo người đăng nhập; tick xong ghi thẳng vào DB |
| Danh sách dự án | bảng `du_an` + `viec`, tự đếm tiến độ / trễ / chờ duyệt |
| Badge sidebar | đếm việc thật đang chờ |
| Xếp lịch | chạy bộ xếp lịch, xem kết quả, gửi duyệt, duyệt |
| Chat | hiểu câu, dựng việc, chạy thử lịch, gửi duyệt |
| Gantt theo giờ | tải từng người từng ngày, cảnh báo quá tải |
| Thanh trên cùng | tên và vai trò lấy từ bảng `nguoi` |

Các màn còn lại (La bàn, Hướng dẫn, Kaizen, Kho skill, Máy agent, Phòng làm
việc, Bảng việc, Quản trị mục tiêu, Báo cáo) **vẫn dùng dữ liệu mẫu** — lược đồ
hiện chưa có bảng cho nội dung của chúng, hoặc chúng chờ bộ xếp lịch.

## Bộ xếp lịch

Code thuần, **không gọi LLM**. Mô hình ngôn ngữ hiểu câu giỏi nhưng tính ràng
buộc tệ — nó sẵn sàng nhét 14 giờ việc vào một ngày 8 giờ mà không thấy sai.
Việc "xếp vào ô nào" do code thường làm, ràng buộc cứng và kiểm chứng được.

Nguyên tắc: **không bao giờ nhét quá quỹ giờ**. Không vừa thì đẩy sang ngày
sau và báo cảnh báo, chứ không ép.

Ràng buộc đang áp:

| | |
|---|---|
| Quỹ giờ | `nguoi.quy_gio_ngay`, việc dài bị cắt thành nhiều ngày |
| Ngày nghỉ | lễ toàn công ty và phép riêng từng người |
| Cuối tuần | bỏ qua, trừ khi bật "xếp cả thứ bảy chủ nhật" |
| Phụ thuộc | `phu_thuoc_viec`; vòng tròn được phát hiện và báo |
| Mốc hợp đồng | `du_an.ngay_ket_thuc` |
| Chọn người | việc chưa gán giao cho thành viên dự án rảnh nhất |

Cảnh báo sinh ra: trễ hạn (kèm số ngày), quá tải (kèm **số giờ còn thiếu**),
vượt mốc hợp đồng, phụ thuộc vòng tròn, chưa có người nhận, thiếu định mức giờ.

```
src/lib/scheduler.ts   thuật toán thuần, không dính React hay Supabase
src/lib/ngay.ts        tính ngày ở UTC, tránh lệch múi giờ
src/lib/lapLich.ts     gom dữ liệu Supabase → chạy → sinh đề xuất
```

```bash
npm run test:scheduler
```

30 phép thử: ràng buộc quỹ giờ, ngày nghỉ, phụ thuộc, cảnh báo, dữ liệu thiếu,
tự chọn người, thứ tự ưu tiên, và một kịch bản 15 việc 2 người.

### Lịch không tự áp vào việc

Bộ xếp lịch chỉ **đề xuất**. Kết quả ghi vào `de_xuat_lich` trạng thái
`cho_duyet`, và việc chỉ đổi thật khi quản lý hoặc quản trị bấm Duyệt — RLS
chặn ở đúng chỗ đó. Lý do: một thuật toán xếp sai vào giữa tuần có thể đảo lộn
việc của cả phòng.

Duyệt là **cập nhật** việc đã có, không tạo việc mới. Duyệt lần hai bị chặn.

## Đưa lên Cloudflare

Cấu hình đã dựng sẵn: `npm run build` tự sinh `dist/_headers` (CSP sinh từ
`VITE_SUPABASE_URL`, HSTS, cache đúng) và `dist/_redirects`. Các bước bấm nút,
dữ liệu cần khai, và cách tạo tài khoản cho người thật: **`TRIEN-KHAI.md`**.

## Gantt theo giờ

Mỗi người một hàng, mỗi ngày một cột, **trong ô là số giờ làm thực của ngày đó**.
Ô đỏ là vượt quỹ giờ. Xem 1, 2 hoặc 4 tuần, lùi tới tuỳ ý.

Giờ này đọc từ bảng `lat_viec`, không phải chia đều từ `bat_dau` đến `han`. Lý
do: một việc 8 giờ trải hai ngày có thể là 6+2 hay 4+4, và nếu giữa đó có ngày
lễ thì còn khác nữa. Chia đều sẽ ra một bức tranh trông hợp lý nhưng sai — tệ
hơn là không vẽ, vì không ai biết nó sai.

`lat_viec` chỉ được ghi khi **một đề xuất lịch được duyệt**. Việc tạo tay hoặc
sửa ngày tay không sinh ra giờ từng ngày, và màn này nói thẳng điều đó thay vì
hiện bảng trống. Nếu ai đó sửa ngày tay sau khi duyệt, Gantt hiện cảnh báo
"giờ đã cũ so với ngày của việc" chứ không vẽ số sai.

## Chat AI Agent

Nói việc cần làm bằng tiếng Việt bình thường; agent hiểu câu, dựng việc, chạy
thử lịch rồi đưa xem. **Không ghi gì khi chưa bấm xác nhận**, và lịch vẫn phải
qua người duyệt.

Hai chặng, tách hẳn nhau:

| | Hiểu câu | Xếp lịch |
|---|---|---|
| Ai làm | Claude, hoặc bộ luật | code thuần |
| Vì sao | câu người nói rất đa dạng | ràng buộc phải kiểm chứng được |
| Hỏng thì sao | lui về bộ luật | không có, đã test 30 ca |

Mô hình ngôn ngữ hiểu câu giỏi nhưng tính ràng buộc tệ. Nên nó chỉ được phép
dịch câu thành dữ liệu; mọi quyết định "xếp vào ô nào" là code thường.

### Chèn API key ở đâu

Một chỗ duy nhất, **secret của Supabase**, không phải file nào trong repo:

```bash
./supabase/dat-khoa.sh
```

Nhận cả khoá Claude lẫn OpenAI. Chi tiết, chi phí và cách thu hồi khoá đã lộ:
`supabase/functions/README.md`. Lưới an toàn: `npm run soat-khoa` dừng lại nếu
có khoá lọt vào git.

Khoá **không bao giờ** được đặt vào `.env`, `src/`, hay bất kỳ file nào đi vào
bundle trình duyệt — ai mở DevTools cũng đọc được và tiêu tiền của anh.

### Đường lui khi chưa có khoá API

Không có khoá nào thì Edge Function trả 503 và app **lui về bộ luật**
trong `src/lib/agent/docTiengViet.ts` — hiểu được câu giao việc, xếp lại lịch
và báo nghỉ hay gặp, và nói rõ với người dùng rằng câu được đọc bằng luật.
Không im lặng hỏng, không giả vờ hiểu.

### Không tin dữ liệu LLM trả về

`kiemYDinh()` lọc lại mọi thứ Claude trả: số lượng âm về 1, 9999 kẹp xuống 50,
giờ âm thành null, ưu tiên 99 bị bỏ, ngày sai khuôn bị bỏ chứ không đoán, tên
việc rỗng thành câu hỏi lại, loại ý định lạ bị bỏ hẳn. Có test chạy với dữ liệu
rác cố ý.

```
src/lib/agent/yDinh.ts         hình dạng ý định + lược đồ cho Claude + lớp kiểm
src/lib/agent/docTiengViet.ts  đọc câu bằng luật, không cần mạng
src/lib/agent/chay.ts          điều phối: câu → việc → lịch thử → đề xuất
supabase/functions/agent/      gọi Claude; khoá API chỉ nằm ở đây
```

```bash
npm test   # 30 phép thử bộ xếp lịch + 53 phép thử agent
```

Triển khai, chi phí, đổi mô hình: xem `supabase/functions/README.md`.

## Tầng dữ liệu

```
src/lib/supabase.ts        client, tự phát hiện chế độ demo
src/lib/database.types.ts  kiểu khớp lược đồ SQL
src/lib/auth.tsx           phiên đăng nhập, hồ sơ, vai trò
src/lib/queries.ts         các hàm đọc/ghi
src/hooks/useQuery.ts      theo dõi tải/lỗi, bỏ kết quả về muộn
src/hooks/useDuLieu.ts     hook cho từng loại dữ liệu
```

Phân quyền **không** ép ở đây. Ẩn nút chỉ là trang trí; chặn thật nằm ở Row
Level Security trong Postgres (xem `supabase/README.md`).

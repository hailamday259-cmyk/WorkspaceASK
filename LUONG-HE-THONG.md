# Luồng vận hành ASK Group Workspace — sơ đồ cây

> Soát từ mã nguồn và cơ sở dữ liệu thật ngày 2026-12-25, không viết từ trí nhớ.
> **27 bảng · 5 hàm Edge · 22 màn hình · 14 skill · 58 định mức giờ · 1.225 ca kiểm tự động.**
>
> Tệp này mô tả **cơ chế**. Quy trình cho người dùng nằm ở [`SOP.md`](SOP.md).

---

## 1. Bản đồ toàn hệ thống

```
NGƯỜI DÙNG (trình duyệt)
│
├── Đăng nhập ──────────────── Supabase Auth (GoTrue) → JWT
│                               │
│                               └── auth.uid() là thứ MỌI chính sách RLS bám vào
│
├── Ghi / đọc dữ liệu ───────── PostgREST → Postgres
│   │                            ▲
│   │                            └── Row Level Security = LỚP CHẶN THẬT
│   │                                (nút ẩn trên giao diện chỉ để đỡ rối mắt)
│   │
│   └── KHOÁ API KHÔNG BAO GIỜ Ở ĐÂY. Trình duyệt chỉ giữ publishable key.
│
└── Gọi model AI ───────────── Edge Function (Deno, chạy trên máy chủ)
    │
    ├── agent        hiểu câu → ý định có cấu trúc
    ├── soan-lich    tự soạn đề xuất việc theo lịch
    ├── lam-viec     chạy từng bước của một việc
    ├── doc-drive    đọc Google Sheets công khai
    └── kaizen       quét chất lượng đầu ra ban đêm
         │
         └── Khoá API nằm trong SECRET của Supabase, không rời máy chủ
```

**Ba ranh giới không được phá:**

| Ranh giới | Vì sao |
|---|---|
| Khoá API chỉ ở secret máy chủ | Mọi thứ trong bundle trình duyệt đều đọc được bằng DevTools |
| Model không bao giờ ghi thẳng vào bảng `viec` | Model sai mà **không kêu**; việc đã vào bảng thì chảy tiếp sang Gantt, quỹ giờ, KPI của người thật |
| Phân quyền ở Postgres, không ở React | Ai lách qua giao diện vẫn bị RLS chặn |

---

## 2. Luồng chính: từ câu chat đến việc trong bảng

```
① Người dùng gõ câu ở Trang chủ
│   (kèm được: tệp .csv/.xlsx, link Google Sheets, chọn skill, chọn model)
│
├─② App TỰ CHỌN SKILL theo tác vụ ─────────── src/lib/agent/skillMacDinh.ts
│   │   câu lên lịch      → skill lập lịch
│   │   có tệp bảng       → + skill đọc bảng CSV/Excel
│   │   câu vu vơ         → không áp skill nào
│   │
│   └── Đọc kho skill DƯỚI QUYỀN NGƯỜI DÙNG, rồi ghép nguyên văn
│       tiêu chí vào TRƯỚC câu. Thứ tự này quan trọng: đặt sau thì
│       model đã đọc xong yêu cầu mới gặp tiêu chí, và nó trả lời
│       theo yêu cầu, lấy tiêu chí làm tham khảo.
│
├─③ Đính kèm tệp ──────────────────────────── src/lib/tepDinhKem.ts
│   │   .csv .tsv .txt .md → đọc thẳng
│   │   .xlsx .xls         → bóc từng sheet, cắt ở 60.000 ký tự
│   │   link Google Sheets → hàm doc-drive (chỉ tệp đã chia sẻ công khai)
│   │   .pdf .docx ảnh     → CHƯA ĐỌC ĐƯỢC
│   │
│   └── Trần câu gửi lên: 80.000 ký tự (_shared/gioiHan.ts)
│
├─④ Hàm agent gọi model ──────────────────── _shared/goiModel.ts
│   │
│   │   ★ CHỖ DUY NHẤT TRONG CẢ HỆ THỐNG GỌI MODEL
│   │     Tham số `chuan` là BẮT BUỘC — quên là không biên dịch được.
│   │     Đường nào cố ý không kèm skill phải truyền KHONG_CO_CHUAN,
│   │     grep ra được, và phải ghi lý do ngay tại chỗ.
│   │
│   ├── claude    → api.anthropic.com
│   ├── openai    → api.openai.com (đổi được qua OPENAI_BASE_URL)
│   ├── gemini    → generativelanguage.googleapis.com
│   │               khoá ở HEADER x-goog-api-key, không phải ?key= trên URL
│   │               (tham số truy vấn lọt vào log mọi chặng trung gian)
│   └── ask_chat  → dịch vụ chat công ty (SSE, không ép được khuôn JSON)
│
│   Chọn bên: `nha` gửi kèm model đã chọn → nếu không có thì
│             NHA_CUNG_CAP → nếu không thì Claude → OpenAI → Gemini → chat
│
├─⑤ Model trả JSON có cấu trúc ───────────── _shared/yDinh.ts (lược đồ)
│   │
│   └── Gemini không nhận JSON Schema đầy đủ, phải đổi sang tập con
│       OpenAPI: _shared/luocDoGemini.ts
│
├─⑥ Client KIỂM LẠI lần nữa ──────────────── src/lib/agent/kiemYDinh.ts
│   │   Không tin model. Sai khuôn thì thành "không hiểu", không thành
│   │   dữ liệu rác trong bảng.
│   │
│   └── Model không hiểu → lui về BỘ LUẬT (src/lib/agent/docCau.ts),
│       chỉ nhận các mẫu thường gặp, và NÓI RÕ là đang dùng luật
│
├─⑦ Tra giờ cho từng việc ────────────────── src/lib/agent/chay.ts
│   │   người dùng nói rõ giờ    → dùng số đó
│   │   tên khớp 1 dòng định mức → lấy giờ của dòng đó (58 loại việc)
│   │   khớp 2 dòng ngang nhau   → KHÔNG ĐOÁN, về tạm tính 2 giờ
│   │
│   └── Chuẩn hoá tên dùng [đĐ]: NFD không tách Đ hoa, nên bản cũ biến
│       "Đặt guest post" thành "đat guest post" và không ai khớp được
│
├─⑧ Bộ xếp lịch — CODE THUẦN, KHÔNG GỌI LLM ─ src/lib/scheduler.ts
│   │
│   │   Vì sao tách: model hiểu câu rất giỏi nhưng tính ràng buộc rất tệ —
│   │   nó sẵn sàng nhét 14 giờ việc vào một ngày 8 giờ mà không thấy sai.
│   │
│   └── Không bao giờ vượt quỹ giờ. Không vừa thì đẩy sang ngày sau
│       và BÁO CẢNH BÁO, chứ không ép.
│
├─⑨ Hiện bản đề xuất cho người xem
│   │   mấy việc · mỗi việc mấy giờ · dự án nào · dự án nào sẽ tạo mới
│   │
│   └── ★ CHƯA GHI GÌ VÀO CƠ SỞ DỮ LIỆU Ở BƯỚC NÀY
│
└─⑩ Người bấm DUYỆT → mới ghi
    │
    ├── Đổi trạng thái đề xuất trước, tạo việc sau.
    │   Không có quyền duyệt thì bước đầu trả 0 dòng vì RLS lọc mất,
    │   hàm dừng tại đó và KHÔNG tạo việc nào.
    │
    └── Nhìn viec_id mà rẽ hai chiều:
        có id → UPDATE (xếp lại việc đã có)
        null  → INSERT (việc mới do lượt tự động đề xuất)
```

---

## 3. Luồng soạn lịch tự động

```
Bộ hẹn giờ bên ngoài  ──POST /functions/v1/soan-lich──┐
   (header x-soan-secret)                             │
Hoặc: tab Tự động → nút "Soạn thử ngay" (quản trị) ───┤
                                                      ▼
                                          ┌───────────────────────┐
                                          │ ① LẤY SKILL TRƯỚC     │
                                          │ lap_lich_tu_ke_hoach  │
                                          └───────────┬───────────┘
                                                      │
                            kho chưa có skill? ───────┼──► DỪNG HẲN, trả 412
                                                      │    (không soạn chay)
                                                      ▼
                                          ┌───────────────────────┐
                                          │ ② Với MỖI dự án đang  │
                                          │    chạy:              │
                                          │  · đọc việc đang mở   │
                                          │  · đọc bảng định mức  │
                                          │  · tiêu chí TRƯỚC câu │
                                          │  · gọi model          │
                                          └───────────┬───────────┘
                                                      │
                          một dự án hỏng? ────────────┼──► ghi lý do, ĐI TIẾP
                                                      │    dự án sau
                                                      ▼
                                          ┌───────────────────────┐
                                          │ ③ LỌC trước khi ghi   │
                                          │  · bỏ ý định không    │
                                          │    phải tạo việc      │
                                          │  · bỏ việc ĐÃ CÓ      │
                                          │  · giờ: model nói →   │
                                          │    định mức → 2h      │
                                          └───────────┬───────────┘
                                                      │
                                      không còn việc nào? ──► KHÔNG ghi gì
                                                      │       (thà không đề xuất
                                                      ▼        còn hơn đẻ việc)
                                          ┌───────────────────────┐
                                          │ ④ GHI de_xuat_lich    │
                                          │   trạng thái cho_duyet│
                                          │   nguon = 'tu_dong'   │
                                          │   chuan_ma = skill    │
                                          │   mo_hinh = model nào │
                                          └───────────┬───────────┘
                                                      ▼
                                          Màn Duyệt lịch: nhãn
                                          "Máy soạn theo lịch"
                                          + ghi rõ skill và model
                                                      │
                                                      ▼
                                          NGƯỜI BẤM DUYỆT → mới vào bảng viec
```

---

## 4. Vòng đời một việc

```
chua_lam ──► dang_lam ──► ai_dang_chay ──► cho_nguoi ──► xong
    │            │              │              │
    │            │              │              └── AI làm xong, chờ người soát
    │            │              └── hàm lam-viec đang chạy từng bước
    │            └── người nhận việc
    └── vừa tạo

              └──────────► huy (bỏ, ở bất kỳ điểm nào)
                  dang_dung (tạm dừng giữa chừng)
```

Điều kiện để nút **"giao cho AI"** mở ra (`src/lib/chayDuoc.ts`):

```
việc có gắn chuan_ma (skill)?           ──không──► KHOÁ NÚT
     │ có                                           "chưa có tiêu chí nào để model làm theo"
     ▼
skill đó có bước nào chạy được không?   ──không──► KHOÁ NÚT
     │ có
     ▼
bước có đòi bằng chứng từ công cụ?      ──có────► CHẶN BƯỚC ĐÓ
     │ không                                      (model không mở được trang,
     ▼                                             cho chạy là nó bịa số liệu)
  CHẠY ĐƯỢC
```

---

## 5. Vòng Kaizen

```
Webhook đêm (x-kaizen-secret) ──► hàm kaizen
                                     │
                                     ├── đọc đầu ra gần đây của các model
                                     ├── chấm theo tiêu chí của skill
                                     ├── ghi bai_hoc
                                     └── ghi lan_quet (số đạt / số hỏng)
                                           │
                                           ▼
                                   Màn Kaizen AI: xem kết quả
                                           │
                                           ✗ CHƯA CÓ: tự sửa văn skill
```

---

## 6. Phân quyền — ai làm được gì

```
quan_tri ─── mọi thứ, kể cả tạo dự án mới, nạp skill, nạp định mức
   │
quan_ly ──── duyệt lịch · sửa việc trong dự án mình quản lý
   │         thêm khách hàng · nhập skill
   │         ✗ KHÔNG tạo được dự án mới
   │
nhan_vien ── tạo và sửa việc CỦA CHÍNH MÌNH
   │         ✗ không duyệt, không sửa việc người khác
   │
chi_xem ──── chỉ đọc
```

Thực thi ở ba lớp, và **chỉ lớp dưới cùng là thật**:

```
React: ẩn nút          → chỉ để đỡ rối mắt
quyen(): trả cờ        → tự khai là "cosmetic only", KHÔNG phải để chặn
RLS trong Postgres     → ★ LỚP CHẶN THẬT
```

**Bẫy đã cắn thật:** RLS **không báo lỗi** khi chặn UPDATE/DELETE — hàng vô hình,
câu lệnh ảnh hưởng **0 dòng**. Và khi chặn INSERT/upsert, PostgREST trả
**`201 Created` với thân RỖNG**. Nên **mọi lệnh ghi đều phải kiểm `data.length`**,
không thì "lưu thành công" mà chẳng có gì được lưu.

---

## 7. Dữ liệu — 27 bảng, nhóm theo việc

```
NGƯỜI & QUYỀN      nguoi · thanh_vien_du_an
KHÁCH & DỰ ÁN      khach_hang · du_an · muc_ho_so · ho_so_du_an (La bàn, 11 mục)
VIỆC               viec · lat_viec (giờ từng ngày) · phu_thuoc · ngay_nghi
ĐỀ XUẤT            de_xuat_lich  ★ cửa duy nhất để model chạm vào lịch
CHUẨN NGHỀ         chuan_skill (14) · buoc_chuan · dinh_muc_viec (58)
AGENT              agent (20) · agent_du_an · tien_trinh
ĐO LƯỜNG           kpi · muc_tieu · han_muc_ai · nhat_ky
KAIZEN             bai_hoc · lan_quet
```

`lat_viec` dễ bị quên: bảng `viec` chỉ giữ ngày đầu và ngày cuối. Không lưu
lát theo ngày thì **Gantt vẽ được thanh nhưng không vẽ được tải**.

---

## 8. Cần cải thiện — xếp theo mức đau

### 🔴 Đau nhất: vòng Kaizen chưa khép

```
HIỆN CÓ:  chạy việc → chấm điểm → ghi bài học → ...dừng ở đó
CẦN CÓ:   ...→ Claude đọc bài học + lịch sử yêu cầu → ĐỀ XUẤT SỬA VĂN SKILL
                                                      → người duyệt → skill mới
```

Đây chính là vế thứ hai trong luật anh đặt ngày 25/12, và là phần **chưa dựng**.
Không có nó thì skill viết một lần sẽ cũ dần so với cách người dùng thật sự đặt
yêu cầu, mà không ai biết nó đang cũ.

### 🔴 Không có bộ hẹn giờ trong app

Lượt soạn lịch và lượt quét Kaizen đều phải gọi từ bên ngoài. Tab *Tự động* hiện
chỉ có một nút bấm tay. Cần bảng lịch thật: lần chạy tới, lần gần nhất, lịch sử
từng lượt, bật/tạm dừng.

### 🟠 Đọc tệp còn hẹp

| Đọc được | Chưa đọc được |
|---|---|
| .csv .tsv .txt .md | **.pdf** — hay gặp nhất với tài liệu khách |
| .xlsx .xls | **.docx** — brief thường ở dạng này |
| Google Sheets công khai | **ảnh** — ảnh chụp màn hình báo cáo |
| | Drive riêng tư (cần OAuth) |
| | Thư mục Drive |

### 🟠 Không có công cụ lấy bằng chứng

PageSpeed, Google Search Console, công cụ crawl bản đồ link — **chưa nối cái nào**.
Hệ quả thẳng: mọi bước đòi bằng chứng từ công cụ đều phải người làm, và luật cứng
trong skill cấm model bịa số liệu, nên nó **phải** từ chối. Đây là trần năng lực
thật của cả hệ thống, không phải lỗi.

### 🟡 Đồng bộ nhiều máy

Thay đổi của người này chưa hiện sang máy người kia; phải tải lại trang. Bus đổi
dữ liệu hiện chỉ chạy trong một tab. Cần Supabase Realtime.

### 🟡 Chat chỉ có một luồng chung

Chưa có chat theo phòng. Mọi câu đi vào cùng một chỗ.

### 🟡 Màn khách hàng thiếu hai cột

Hợp đồng và Giai đoạn gần nhất — cố ý chưa làm, nhưng người dùng hay hỏi.

### 🟢 Chi tiết kỹ thuật đáng dọn

- **Trần token của Gemini**: để 16.000. Model có suy nghĩ tính cả token nghĩ vào
  trần này, nên tệp cực lớn vẫn có thể chạm. Hiện báo lỗi rõ ràng, nhưng chưa tự
  chia nhỏ yêu cầu.
- **Lịch sử migration dễ lệch**: trộn `db push` với dán tay vào SQL Editor là sinh
  lỗi `already exists`. Nên có một lệnh kiểm trước khi push.
- **Khoá OpenAI đã lộ trong ảnh chụp màn hình** và **chưa xác nhận đã thu hồi**.
  Việc này đáng làm trước mọi thứ ở trên.

---

## 9. Thứ đang giữ hệ thống không trôi

```
1.225 ca kiểm tự động, trong đó:
│
├── ca thuần (hàm không gọi mạng)      — chạy trong mili-giây
├── ca Deno chạy THẬT hàm Edge         — vào model giả dưới máy, soi thân yêu cầu
└── ca trình duyệt (Playwright)        — bấm nút thật, soi cơ sở dữ liệu thật
                                          sau khi bấm

Ba cổng phải xanh trước mỗi lần đẩy mã:
  npx tsc -b --noEmit     kiểu dữ liệu
  npm test                1.225 ca
  npm run soat-khoa       không có khoá hay email người thật trong mã
```

Một quy tắc đã cứu nhiều lần: **bộ kiểm phải dựng lại được đúng lỗi người dùng
gặp**, không chỉ kiểm đường chạy thuận. Lỗi Gemini trả rỗng khi kèm tệp được tìm
ra đúng theo cách đó.

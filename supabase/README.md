# Supabase — lược đồ và phân quyền

Dự án Supabase: `hqrglhgilnhfjtytquav`

## Chạy migration

Trên Supabase (SQL Editor hoặc CLI), chạy đúng thứ tự:

```bash
supabase db push
```

Hoặc dán lần lượt `migrations/0001_schema.sql` → `0002_rls.sql` → `0003_nhat_ky.sql`
vào SQL Editor.

**Không chạy `tests/shim_auth.sql` trên Supabase.** File đó chỉ giả lập
`auth.uid()` để kiểm thử lược đồ trên Postgres thuần; Supabase đã có sẵn
schema `auth`.

## Kiểm thử phân quyền trên máy

```bash
psql -f supabase/tests/shim_auth.sql -f supabase/migrations/0001_schema.sql -f supabase/migrations/0002_rls.sql -f supabase/migrations/0003_nhat_ky.sql
```

```bash
psql -f supabase/tests/rls_test.sql
```

Mỗi dòng kết quả in ra phép thử, kết quả thực tế và kết quả mong đợi.

## Bốn vai trò

| Vai trò | Đọc | Ghi |
|---|---|---|
| `quan_tri` | mọi dự án | mọi thứ, can thiệp trực tiếp mọi dự án |
| `quan_ly` | dự án là thành viên | toàn quyền trong dự án mình phụ trách; duyệt đề xuất của agent |
| `nhan_vien` | dự án mình tham gia | chỉ việc giao cho **chính mình**; nhờ người khác hỗ trợ (người kia phải bấm nhận) |
| `chi_xem` | dự án mình tham gia | không ghi được bảng nào |

Quyền ép ở tầng Postgres bằng Row Level Security, không ép ở giao diện.
Ẩn nút trên màn hình chỉ là trang trí — ai cũng gọi thẳng API được.

## Chốt chặn của luồng agent

Agent **không** ghi vào bảng `viec`. Nó ghi đề xuất vào `de_xuat_lich`
(trạng thái `cho_duyet`). Chỉ `quan_tri` và `quan_ly` đổi được trạng thái
sang `da_duyet` — nhân viên **không tự duyệt được đề xuất của chính mình**.
Đây là điểm chặn chính giữa "chat một câu" và "15 việc nằm trong lịch".

## Nhật ký

Mọi thay đổi trên `viec`, `du_an`, `nguoi`, `de_xuat_lich`, `kpi_thuc_te`
đều ghi vào `nhat_ky`: ai sửa, sửa gì, trước và sau. Không ai sửa hay xoá
được nhật ký (bảng không có policy insert/update/delete; chỉ trigger
`security definer` ghi được).

Edge Function của agent đặt `app.boi_agent = true` trước khi ghi, để nhật ký
phân biệt được thay đổi do agent và do người.

## Còn thiếu

`dinh_muc_viec` (định mức giờ cho từng loại việc) và `nguoi.quy_gio_ngay`
đang rỗng / để mặc định 6 giờ. Không có hai thứ này thì bộ xếp lịch không
có khái niệm quá tải, và lịch sinh ra chỉ là danh sách có gắn ngày.


## 0004 — sửa lỗi ngay_nghi

`0001` đặt khoá chính `(ngay, nguoi_id)` cho `ngay_nghi`. Cột nằm trong khoá
chính của Postgres luôn NOT NULL, nên dòng nghỉ lễ toàn công ty (`nguoi_id`
null) **không chèn được**, trái đúng ý định ghi trong chính bảng đó — `0001`
còn tạo sẵn `ngay_nghi_toan_cty_idx` cho trường hợp này nhưng không bao giờ
dùng tới. `0004` bỏ khoá chính và thay bằng chỉ mục duy nhất từng phần.

Lỗi này chỉ lộ ra khi chèn thật một ngày lễ, không lộ ra lúc chạy migration.

## Đọc PDF và ảnh (hàm `doc-tep`)

PDF và ảnh không đọc được ở trình duyệt, nên chúng đi qua hàm Edge
`doc-tep`, ở đó Gemini rút chữ. Gemini đọc PDF bằng **thị giác**, nên PDF
scan cũng ra chữ — không cần OCR riêng, không cần Document AI.

Cần gì:

```bash
npx supabase secrets set GEMINI_API_KEY=... --remote=<project>
npx supabase functions deploy doc-tep --use-api --remote=<project>
```

Và bật **Generative Language API** trong Google Cloud của dự án ấy. Chưa
bật thì Gemini trả đúng câu "has not been used in project…", và hàm
truyền nguyên câu đó cho người dùng thay vì nuốt đi.

Biến tuỳ chọn:

- `GEMINI_MODEL_TEP` — model dùng riêng cho việc rút chữ. Mặc định
  `gemini-2.5-flash`: đây là việc chép chữ, không phải việc suy luận, nên
  model rẻ là đủ.
- `GEMINI_BASE_URL` — trỏ sang cổng trung gian, hoặc sang Gemini giả khi
  chạy bộ kiểm.

Điều phải biết trước khi bật: **nội dung tệp đi qua máy chủ Google**. Tệp
txt, csv, xlsx vẫn đọc ngay trong trình duyệt và không đi đâu cả; chỉ PDF
và ảnh mới gửi lên. Hợp đồng, báo giá, dữ liệu khách hàng nằm trong nhóm
sau.

Word (.doc, .docx) vẫn chưa đọc được: Gemini không nhận `.docx`, và cách
đúng là tự giải nén tại chỗ (nó là tệp ZIP chứa XML) chứ không gửi đi đâu.

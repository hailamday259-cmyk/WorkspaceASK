# Bộ kit đo lường ASK Workspace

Đo **cách app thật sự hoạt động**, theo năm tiêu chí: Prompt · Kết quả đầu ra ·
Tính logic · Khả năng xử lý việc · Thời gian phản hồi.

Trước khi đọc tiếp, hai câu quan trọng nhất của tài liệu này:

> **Bộ kit này KHÔNG chấm được chất lượng câu chữ của model.** Nó chấm app.
>
> **Và một tiêu chí không đo được thì báo là "chưa đo được", không báo là đạt.**
> Một lượt chạy hỏng khung thử sẽ KHÔNG hiện ra toàn màu xanh.

---

## Đo được gì, không đo được gì

| Tiêu chí | Kit đo được | Kit KHÔNG đo được |
|---|---|---|
| **Prompt** | Thân thật gửi lên model: tổng ký tự, bao nhiêu ký tự là tiêu chí skill, skill có đứng **trước** câu người dùng không, có trong trần 80.000 ký tự không, có rò thư/khoá ra ngoài không | Văn skill viết hay hay dở |
| **Kết quả đầu ra** | Đúng loại ý định, đủ trường bắt buộc, không bịa dự án ngoài dữ liệu thật, không việc tên rỗng, giờ ước tính 0–24, ca cần hỏi lại thì có hỏi lại | **Nội dung kế hoạch có tốt không** — cần model thật, xem chế độ L3 |
| **Tính logic** | Việc trùng tên có cảnh báo và **không bị tự bỏ**; ngày không vượt quỹ giờ; không xếp vào ngày nghỉ; thứ tự phụ thuộc | |
| **Khả năng xử lý** | Bao nhiêu ca đi hết luồng không cần người chữa; bao nhiêu ca hỏng hẳn; bao nhiêu việc thật sự ghi vào CSDL sau khi duyệt | |
| **Thời gian phản hồi** | p50 / p95 / đỉnh từng chặng, đo bằng **lúc dòng tiến trình hiện trên màn** — tức là thứ người dùng thật sự thấy | **Thời gian model thật**, vì máy giả trả lời tức thì |

Một ca **hỏi lại** vẫn tính là đi hết luồng. Hỏi lại đúng lúc là hành vi đúng,
không phải hỏng.

## Ba tầng đo

| Tầng | Cần gì | Đo được | Mặc định |
|---|---|---|---|
| **L1 — thuần** | không gì cả | chính bộ chấm: `npm run test:danhgia` | bật, nằm trong `npm test` |
| **L2 — khung thử** | Postgres + PostgREST cục bộ + máy model giả + trình duyệt | bốn tiêu chí đầu, trọn vẹn; thời gian trừ chặng model | chạy tay |
| **L3 — model thật** | khoá model thật + Supabase thật | **chất lượng đầu ra** và thời gian model thật | **tắt** |

L3 tắt vì nó tốn tiền thật và ghi vào dự án thật. Muốn chạy thì trỏ
`DG_APP` vào bản web nối model thật, **trên một dự án nháp**, và bỏ máy giả đi.
`DG_DUYET=1` sẽ bấm nút duyệt và ghi việc thật — đừng bật trên dự án đang chạy.

## Chạy L2

```bash
# 1. Postgres + PostgREST cục bộ (xem supabase/tests/README nếu chưa dựng)

# 2. Máy model giả, đứng trước cổng Supabase cục bộ
DG_SAU=http://localhost:54401 npm run do-luong:may

# 3. Bản web trỏ vào máy giả
#    .env.local:  VITE_SUPABASE_URL=http://localhost:54410
npx vite --port 5178

# 4. Lái trình duyệt qua từng ca
npm run do-luong:chay

# 5. Chấm
npm run do-luong -- danh-gia/ket-qua/luot-<dấu-thời-gian>.json
```

### Biến môi trường

| Biến | Mặc định | Nghĩa |
|---|---|---|
| `DG_APP` | `http://localhost:5178/` | bản web cần đo |
| `DG_TAI_KHOAN` / `DG_MAT_KHAU` | `ql@ask.vn` / `123456` | tài khoản đăng nhập |
| `DG_CONG` | `54410` | cổng máy giả |
| `DG_SAU` | `http://localhost:54401` | cổng Supabase cục bộ phía sau |
| `DG_DUYET` | tắt | `1` để bấm duyệt và đo luôn chặng ghi CSDL |
| `DG_CHO` | `14000` | chờ tối đa mỗi ca, mili-giây |

## ĐỪNG chạy với Supabase thật

`chay.cjs` đăng nhập bằng tài khoản mẫu, gửi hàng chục câu, và nếu bật
`DG_DUYET=1` thì ghi việc thật. Trên dự án thật là rác đầy bảng việc.

## Thêm một ca

Viết thêm vào `danh-gia/bo-cau.json`:

- `cau` — đúng câu người dùng sẽ gõ, càng thật càng tốt
- `yDinhDung` — ý định đúng (`khong_hieu` cũng là một đáp án đúng)
- `traLoi` — câu trả lời kịch bản của máy giả; để `null` nếu ca này đúng là
  không hiểu
- các mốc chấm: `soViec`, `skillCan`, `canNguCanh`, `phaiHoiLai`, `duAnChoPhep`

Kịch bản cố định đầu vào của app lại, nên mọi sai lệch đo được đều là của app,
và con số hôm nay so được với con số tuần sau.

## Tệp nào làm gì

| Tệp | Vai trò |
|---|---|
| `src/lib/danhGia/cham.ts` | bộ chấm, **hàm thuần**, năm tiêu chí |
| `src/lib/danhGia/diem.ts` | gom điểm, p50/p95, vẽ bảng |
| `src/lib/__tests__/danhGia.test.ts` | **kiểm chính bộ chấm** — thử cả hướng đúng và hướng hỏng |
| `danh-gia/bo-cau.json` | bộ ca + câu trả lời kịch bản |
| `danh-gia/may-gia.mjs` | máy model giả, ghi lại thân thật gửi lên |
| `danh-gia/chay.cjs` | lái trình duyệt, bấm giờ từng chặng |
| `danh-gia/cham.mjs` | lệnh chấm, in bảng điểm |

Bộ chấm có bộ kiểm riêng vì thước đo sai thì mọi con số sau đều sai — và một bộ
đo rộng tay còn tệ hơn không đo, vì nó cho cảm giác yên tâm giả.

# Kaizen AI — Claude soi bài, rút luật, người duyệt

## Nói thẳng trước: đây KHÔNG phải train lại mô hình

Anh bảo "claude tự train cho model làm đúng chuẩn skill". Em làm được phần
*hiệu quả*, nhưng phải nói rõ cơ chế, vì chỗ này rất dễ hiểu nhầm và hiểu nhầm
thì sẽ trông đợi sai.

**Không ai đụng được vào trọng số của OpenAI hay Anthropic từ app này.** Fine-tune
thật thì phải gửi hàng nghìn cặp dữ liệu lên nhà cung cấp, chờ hàng giờ, trả tiền
train, và nhận về một model riêng — mỗi nhà một kiểu, không dùng chung được.

Cái chạy ở đây là vòng này:

```
sản phẩm model viết ra
  → Claude đọc, so với chuẩn của anh, chấm điểm, chỉ ra từng câu sai
  → rút thành luật ngắn ("Không mở bài bằng 'Trong thời đại ngày nay'")
  → NGƯỜI DUYỆT
  → luật được dán vào prompt mọi lần sau, cho bất kỳ model nào
```

Về mặt kết quả thì giống "nó học dần". Về mặt cơ chế thì khác hẳn, và em nghĩ
khác theo hướng **hợp với việc này hơn**:

| | Fine-tune thật | Cách này |
|---|---|---|
| Thấy được model học gì | Không | Có, từng luật một |
| Sửa / bỏ một luật sai | Phải train lại | Bấm "Bỏ", có hiệu lực ngay |
| Có hiệu lực sau bao lâu | Hàng giờ | Ngay lần gọi tiếp theo |
| Dùng được cho model khác | Không | Có, cả OpenAI lẫn Claude |
| Chi phí train | Có | Không |
| Ai chịu trách nhiệm luật | Không rõ | Người duyệt, có tên trong DB |

Điểm cuối là quan trọng nhất với một agency: khi khách hỏi "sao bài viết thế
này", anh mở ra chỉ được đúng luật nào đang chi phối, ai duyệt, lúc nào.

## Các mảnh ghép

| Thứ | Ở đâu |
|---|---|
| 6 bảng dữ liệu | `supabase/migrations/0006_kaizen.sql` |
| Hàm quét (chạy trên Supabase) | `supabase/functions/kaizen/index.ts` |
| Lịch chạy đêm | `supabase/lich-kaizen.sql` |
| Màn hình + ô tick | `src/components/KaizenAI.tsx` |
| Dựng khối chữ dán vào prompt | `src/lib/loiNhac.ts` |
| Truy vấn | `src/lib/queries.ts` (phần Kaizen) |

### Bảng

- `chuan_skill` — chuẩn nghề của anh. **Claude chấm theo đúng cái này.** Chuẩn
  viết chung chung thì Claude cũng chỉ chấm chung chung được.
- `ket_qua_model` — hàng chờ soi: sản phẩm nào model nào viết ra.
- `lan_quet` — mỗi lần quét một dòng: xong, hỏng, hay bỏ qua vì ô tick tắt.
- `danh_gia_kaizen` — điểm và danh sách lỗi của từng bài.
- `bai_hoc` — luật rút ra. `cho_duyet` → `dang_dung` → `bo`.
- `cai_dat` — một dòng duy nhất, giữ hai ô tick.

## Anh cần làm gì

### 1. Nạp chuẩn nghề — ĐÃ LÀM cho 3 skill đầu

Các skill nghề nằm trong `chuan-nghe/`. Chuẩn trong app sinh thẳng từ đó:

```bash
npm run nap-chuan
```

rồi chạy `supabase/seed/chuan_skill.sql` trên Supabase. Chạy lại bao nhiêu lần
cũng được: `on conflict (ma)` cập nhật chứ không đẻ dòng mới, và mỗi lần cập
nhật thì `phien_ban` tăng lên một.

**Không sửa tay `supabase/seed/chuan_skill.sql`.** Sửa trong `chuan-nghe/` rồi
chạy lại script. Lý do: chép tay một ngưỡng sai một chữ ("50-60" thành "50-70")
thì Claude chấm sai cả tháng mà không ai phát hiện.

Đã nạp **12 bước** từ 3 skill:

| Skill | Bước |
|---|---|
| `audit-technical` | `cn_technical_crawl_audit` (26 hạng mục), `cn_technical_cms_check`, `cn_technical_semantic_html`, `cn_layout_audit`, `v62_1_4_ke_hoach_onsite` |
| `onsite` | `cn_technical_plan`, `cn_onpage_fix_spec`, `cn_technical_gate_plan`, `cn_technical_dev_execute`, `cn_onpage_apply` |
| `plan-seo-tong-the` | `v62_2_3_plan_tong_the`, `v62_2_3_duyet` |

Mỗi chuẩn gồm, theo thứ tự: **Đạt khi** (thứ Claude đối chiếu từng dòng), Phần
bắt buộc trong kết quả, Ô người làm điền, Bẫy hay gặp, Chỉ dẫn chi tiết, LUẬT
v6.2, Luật cứng. Ngưỡng số giữ nguyên văn — đã đối chiếu lại với file gốc.

#### Mục "Kinh nghiệm đã đúc kết" thành bài học luôn

Trong `SKILL.md` của anh đã có sẵn mục **"Kinh nghiệm đã đúc kết"** và **"Luật
chung đã học (chưa đưa vào skill gốc)"**. Đó chính là vòng Kaizen anh đang chạy
tay: người duyệt trả bài → rút ra luật → viết vào skill.

Script nạp các luật đó vào `bai_hoc` ở trạng thái `dang_dung`, khớp đúng bước mà
chúng thuộc về — **15 luật**. Nhờ thế chúng có hiệu lực ngay trong prompt, và
những lần quét sau không rút lại cái đã có.

#### Nạp thêm skill mới

Chép thư mục skill vào `chuan-nghe/` (cần `SKILL.md` và
`references/cac-buoc.md`), rồi `npm run nap-chuan`. Không phải sửa script.

### 2. Nộp sản phẩm vào hàng chờ

Chỗ nào trong quy trình sinh ra bài bằng model, gọi thêm:

```ts
await nopKetQua({
  chuan_ma: 'viet-bai',
  ben: 'openai',
  mo_hinh: 'gpt-4o-mini',
  dau_vao: brief,
  dau_ra: baiViet,
  nguoi_tao_id: toi.id,
})
```

### 3. Dán luật vào prompt

Trước mỗi lần gọi model:

```ts
const luat = await layLoiNhacChuan('viet-bai')
const prompt = luat ? `${brief}\n\n---\n\n${luat}` : brief
```

Đây chính là chỗ "model làm đúng chuẩn hơn". Không có dòng này thì vòng Kaizen
chỉ chấm điểm chứ không cải thiện gì.

### 4. Đặt khoá Claude và bí mật cho lịch

```bash
./supabase/dat-khoa.sh                       # khoá Claude
openssl rand -hex 32                         # sinh bí mật
supabase secrets set KAIZEN_SECRET=<chuỗi vừa sinh>
supabase functions deploy kaizen
```

### 5. Bật lịch đêm

Bật `pg_cron` và `pg_net` trong Dashboard → Database → Extensions, rồi chạy
`supabase/lich-kaizen.sql` trong SQL Editor sau khi thay `<DU_AN>` và
`<KAIZEN_SECRET>`.

### 6. Bật ô tick

Vào màn **Kaizen AI**, tick "Cho phép AI training Model". Mặc định TẮT, và chỉ
quản trị tick được.

## Hai đường vào hàm quét, không có đường thứ ba

Hàm này chạy bằng khoá bí mật của Supabase nên ghi được vào mọi bảng. Nó chỉ
nhận:

1. **Lịch tự động** — gửi kèm header `x-kaizen-secret` khớp `KAIZEN_SECRET`.
2. **Quản trị bấm tay** — gửi kèm JWT, và hàm tự hỏi lại Supabase xem người này
   có đúng là `quan_tri` không, *dưới chính quyền của họ*. Token giả hoặc hết
   hạn thì câu hỏi đó trả rỗng.

Không có khoá, không có token hợp lệ, hoặc token của người không phải quản trị:
401 / 403, không chạy gì.

## Ô "Tự duyệt bài học" — nên để tắt

Bật lên thì luật Claude rút ra được áp dụng ngay, không ai xem. Một luật rút sai
sẽ lái toàn bộ bài viết đi sai mà không ai kịp thấy, và lái *âm thầm*, vì luật
nằm trong prompt chứ không nằm trong bài. Màn hình có cảnh báo chỗ đó.

## Những chỗ đã kiểm

Chạy thật, không phải đọc code:

- 6 migration chạy từ DB trắng: sạch. `cai_dat` không thể có dòng thứ hai
  (dòng thứ hai bị `cai_dat_chi_mot_key` chặn).
- Ô tick TẮT: hàm quét ghi một dòng `bo_qua` kèm lý do, không gọi Claude.
- Ô tick BẬT: soi 2 bài, ghi 2 đánh giá kèm trích dẫn, rút 2 bài học ở trạng
  thái `cho_duyet`.
- Claude bịa ra một `ket_qua_id` không có trong lượt: **bị bỏ**, chỉ 2 đánh giá
  được ghi. Nếu không chặn, một id bịa sẽ ghi đè lên bài của người khác.
- Chạy 3 đêm liên tiếp cùng một lỗi: vẫn đúng 2 bài học, `so_lan_gap` lên 3,
  không đẻ thêm dòng.
- Người duyệt bấm "Bỏ" một luật: đêm sau **không** đề xuất lại, nhưng vẫn đếm
  `so_lan_gap` — để nhìn ra "luật này bị bỏ mà lỗi vẫn tái diễn".
- Claude trả lỗi 500: lần quét ghi `loi`, và **không** đánh dấu bài đã soi, nên
  đêm sau soi lại.
- Giao diện: nhân viên mở được màn nhưng ô tick bị khoá và không có nút quét;
  quản trị tick được, quét được, duyệt được; 390px không tràn ngang.
- 95 bài kiểm tự động đậu, 0 hỏng.

Nạp chuẩn, chạy trên DB trắng:

- 12 chuẩn và 15 bài học vào đủ; chạy lại lần hai vẫn đúng 12 và 15, `phien_ban`
  lên 2 — không đẻ dòng trùng.
- Ngưỡng số giữ nguyên văn: đối chiếu "Title 50-60 ký tự", "110-140 ký tự",
  "LCP không quá 2,5 s", "CLS không quá 0,1", "priority trang chủ 1",
  "PageSpeed Desktop tối thiểu 90" giữa file gốc và DB.
- Quét thật một bài audit với chuẩn `cn_technical_crawl_audit`, bắt lại đúng
  prompt gửi đi: 8.705 ký tự, đủ các mục Đạt khi / Phần bắt buộc / Bẫy / Chỉ dẫn
  chi tiết / LUẬT v6.2 / Luật cứng, **và** 2 luật đã đúc kết của đúng bước đó.
  Gọi `claude-opus-5-6`, effort `high`, có lược đồ JSON.
- Luật mới rút ra vào `cho_duyet`, không tự áp dụng.

## Chỗ chưa làm

- Bước 2 và 3 ở trên (nộp sản phẩm, dán luật) là hai dòng gọi hàm — em đã dựng
  sẵn hàm và kiểm, nhưng **chưa nối vào quy trình thật**, vì quy trình viết bài
  chưa nằm trong app này.
- Chưa có màn soạn `chuan_skill` trên giao diện. Hiện nạp bằng `npm run nap-chuan`.
- Các skill content (`viet-bai`, `viet-brief`, `bo-lsi`, `phan-nhom-tu-khoa`,
  `qc-content-tieu-chuan`) **chưa nạp**: chúng trỏ tới `tieu-chuan/ky-thuat-viet-bai.md`,
  `tieu-chuan/van-tu-nhien.md`, `tieu-chuan/html-ngu-nghia-bo-cuc-blog.md` (các mã
  KT-xx, VTN-xx, H-xx, B-xx) mà **những file đó không có trong máy này**. Nạp
  checklist mà thiếu nội dung các mã thì Claude sẽ tự đoán KT-07 nói gì rồi chấm
  theo cái nó đoán — tệ hơn là không nạp. Anh gửi 3 file tiêu chuẩn đó thì em nạp
  được ngay.

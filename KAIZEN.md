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

### 1. Nạp chuẩn nghề vào `chuan_skill`

Chưa có chuẩn thì Kaizen không soi được gì. Mỗi hạng mục một dòng:

```sql
insert into chuan_skill (ma, ten, noi_dung) values
('viet-bai', 'Viết bài chuẩn SEO', $$
Mỗi bài phải:
1. Có đúng một H1, chứa từ khoá chính.
2. Mỗi H2 chứa ít nhất một LSI trong bộ đã giao.
3. Không mở bài bằng câu sáo ("Trong thời đại ngày nay", "Ngày nay, ...").
4. Mỗi số liệu phải kèm nguồn ngay trong câu.
$$);
```

Viết càng cụ thể, càng kiểm được bằng mắt, thì Claude chấm càng đúng. Tránh
"văn phải tự nhiên" — không ai chấm được câu đó, kể cả người.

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

## Chỗ chưa làm

- Bước 2 và 3 ở trên (nộp sản phẩm, dán luật) là hai dòng gọi hàm — em đã dựng
  sẵn hàm và kiểm, nhưng **chưa nối vào quy trình thật**, vì quy trình viết bài
  chưa nằm trong app này.
- Chưa có màn soạn `chuan_skill` trên giao diện. Hiện nạp bằng SQL.

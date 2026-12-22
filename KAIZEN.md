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

### 2 và 3. Nối vào quy trình — ĐÃ LÀM

Vào **Việc của tôi**, mỗi việc có nút **«Chuẩn & nộp bài»**. Mở ra là bàn làm
việc của việc đó, chạy đúng bốn bước:

1. **Chọn bước chuẩn.** Việc này làm ra sản phẩm của bước nào trong 12 bước. Gắn
   rồi thì nhớ, mở lại vẫn đúng bước đó (`viec.chuan_ma`).
2. **Lấy lời nhắc.** App dựng sẵn khối chữ gồm *tiêu chí đạt* của bước cộng các
   luật đang áp dụng, kèm nút **Chép**. Chép rồi dán thẳng vào ChatGPT hay Claude
   — vì phần lớn việc đang làm ở ngoài app, không phải chờ app tự gọi model.
   Khối này cố tình **không** kèm mục "Chỉ dẫn chi tiết": mục đó dài 5.000 ký tự
   và nói về cách dùng công cụ, dán vào chỉ làm loãng và tốn tiền.
3. **Nộp sản phẩm.** Dán kết quả vào ô, chọn model nào làm (OpenAI / Claude /
   Người tự làm), bấm Nộp. Nó vào `ket_qua_model` kèm `viec_id`, nên điểm chấm
   biết đường quay về đúng việc.
4. **Xem điểm.** Lần quét tới Kaizen chấm xong thì ngay dưới việc hiện: đạt hay
   chưa, bao nhiêu trên 100, từng lỗi kèm mức (Nặng / Vừa / Nhỏ), trích đúng đoạn
   sai, vì sao sai, và câu sửa thành gì.

### App tự chạy bước — nút «Giao cho AI chạy»

Ở những bước chuẩn ghi `Ai làm: AI làm`, bàn làm việc hiện thêm một ô: khai tên
miền dự án rồi bấm **Giao cho AI chạy**. App gọi model, model **tự tải trang
thật**, rồi nộp sản phẩm vào hàng chờ soi. Bấm xong thấy ngay: bên nào chạy, mô
hình gì, tải bao nhiêu trang, tốn bao nhiêu token.

### Giao việc cho AI ngay trong chat

Nhắn thẳng trong Chat, ví dụ *«cho AI chạy việc audit technical onsite trên
vi-du.com»*. Agent khớp tên việc trong CSDL, hiện ra một khối có tên việc, bước
chuẩn và tên miền, rồi **chờ bạn bấm**. Câu chat không bao giờ tự kích hoạt
model: nó tốn token và mở mạng ra ngoài.

Khớp tên cố ý chặt. Trùng hẳn thì thắng tuyệt đối; nhiều việc cùng khớp thì agent
hỏi lại chứ không tự chọn — khớp nhầm nghĩa là model chạy trên dự án của khách
khác. Thiếu tên miền cũng hỏi lại, không đoán.

### Tiến trình: xem model đã tra những gì

Chạy xong, màn hình liệt kê **từng lần model gọi công cụ**: công cụ nào, địa chỉ
nào, kết quả tóm tắt (mã HTTP, số ký tự, số lần chuyển hướng), mất mấy giây, và
bước nào hỏng thì tô đỏ. Tiến trình được ghi luôn vào `ket_qua_model.tien_trinh`
nên soi lại được sau.

**Vì sao cần.** Một bản audit do model viết trông rất chắc chắn kể cả khi nó
không mở nổi trang nào. Không có tiến trình thì người đọc không phân biệt được
"đã kiểm" với "đoán hay". Nên khi model không gọi công cụ lần nào, màn hình nói
thẳng: *"Model không mở trang nào. Sản phẩm dưới đây là suy đoán, chưa có bằng
chứng từ website."*

Ai bấm được: quản trị, quản lý, và nhân viên được giao đúng việc đó. Tài khoản
chỉ xem không bấm được — chặn thật nằm trong hàm `lam-viec`, giao diện chỉ ẩn
nút cho đỡ bấm nhầm.

**Vì sao phải cho model công cụ, không chỉ cho nó cái prompt.** Chuẩn của công ty
bắt *"cột Bằng chứng chỉ được trích nguyên văn dữ liệu công cụ đã trả TRONG LƯỢT
NÀY"*, và Luật cứng cấm bịa số liệu. Một model không có công cụ mà vẫn phải điền
cột Bằng chứng thì chỉ còn một cách là bịa — tức là vi phạm đúng điều chuẩn cấm.
Em kiểm 7 bước AI làm: 6 bước cần công cụ, chỉ `v62_2_3_plan_tong_the` là làm
được bằng chữ nghĩa thuần.

**Ba công cụ model có** (chạy được bằng `fetch`, không cần khoá gì thêm):

| Công cụ | Làm gì |
|---|---|
| `tai_trang` | Tải một URL: mã HTTP, chuỗi chuyển hướng, content-type, HTML |
| `bon_bien_the` | Tải cả 4 biến thể http/https × www/không-www của trang chủ |
| `robots_sitemap` | Tải `/robots.txt` và `/sitemap.xml` |

**Hai thứ model KHÔNG có: PageSpeed và Google Search Console.** Lời nhắc bắt nó
ghi đúng chữ *"Chưa kiểm được"* kèm lý do thiếu công cụ nào cho mọi hạng mục dựa
vào hai thứ đó (điểm PageSpeed, LCP, CLS, INP, số liệu GSC, kiểm `site:domain`).
Ô trên màn hình nói thẳng điều này: ra «Chưa kiểm được» là **đúng chuẩn**, không
phải lỗi. Hạng mục chỉ thấy từ trong trang quản trị thì ra "Chưa xác định: cần
quyền admin".

**Rào chắn.** Model tự chọn URL để tải, nên đây là chỗ nguy hiểm nhất: một câu
chỉ dẫn giấu trong HTML trang khách có thể lái nó đi tải siêu dữ liệu máy chủ
hay một dịch vụ nội bộ. Nên `_shared/web.ts` chỉ cho tải **đúng tên miền người
giao việc khai** và miền con của nó, chặn IP riêng, `localhost`, mọi giao thức
không phải http/https, kiểm lại rào ở **từng chặng chuyển hướng** (một 301 ra
ngoài là cách vòng rào dễ nhất), cắt HTML ở 120.000 ký tự và đặt hạn 15 giây.
Trần cứng: 24 lượt hội thoại, 40 lần tải. Hết trần thì nộp những gì đã làm được.
Một rào còn hở: tên miền trỏ về IP nội bộ (DNS rebinding) thì không chặn được,
vì rào đọc tên chứ không đọc IP sau khi phân giải.

**Ai được bấm:** người được giao việc, quản lý, quản trị. **Chỉ xem thì không**,
kể cả khi có việc mang tên mình — mỗi lần bấm là tiêu tiền thật.

**App không tự chạy lại.** Không có vòng lặp nào tự giao việc cho AI; phải có
người bấm.

Nếu anh muốn gọi thẳng trong code, hai hàm vẫn dùng được:

```ts
const luat = await layLoiNhacChuan('cn_technical_crawl_audit')  // chỉ các luật
const nhac = dungLoiNhacDayDu(ten, noiDungChuan, baiHoc)        // tiêu chí + luật
await nopKetQua({ chuan_ma, ben, mo_hinh, dau_vao, dau_ra, viec_id, nguoi_tao_id })
await giaoChoAI(viecId, 'dugarco.com', 'ghi chú thêm cho model')  // app tự chạy
```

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

## Giao việc cho AI ngay ở Bảng việc

Ngoài màn Chat, mỗi dòng việc ở Bảng việc có nút **Cho AI làm** — ở cả ba cách
xem: Dòng thời gian, Bảng và Kanban.

Nút chỉ hiện khi đủ mọi điều kiện, và im lặng khi thiếu, vì một nút bấm vào là
hỏng thì tệ hơn không có nút:

- không ở chế độ demo (demo không có máy chủ để gọi)
- việc có mã bước chuẩn, và bước đó là bước «AI làm» theo chuẩn nghề
- người đang xem là quản trị, quản lý, hoặc chính người được giao việc

Điều kiện cuối **chỉ để ẩn nút**. Chặn thật nằm ở hàm `lam-viec` và ở RLS của
Postgres. Nhân viên khác bấm được cũng bị từ chối ở máy chủ.

Nút hỏi tên miền trước khi chạy: bảng `viec` không có cột tên miền, mà bước audit
bắt buộc phải biết làm trên trang nào, nên phải hỏi chứ không đoán. Dán cả
`https://` và đường dẫn vào cũng được, app tự cắt.

Khối hiện tiến trình dùng chung một file với màn Chat (`TienTrinhChay.tsx`).
Chép lại thì mỗi lần sửa phải nhớ sửa hai nơi — mà đúng loại lỗi ấy vừa xảy ra
một lần với cảnh báo bằng chứng.

## Chạy nhiều việc một lượt

Mỗi dòng việc AI chạy được có một ô tích. Tích vài việc (hoặc bấm **Chọn tất cả
N việc AI làm được**) là hiện thanh gom ở đầu màn: hỏi tên miền một lần, rồi
chạy cả mẻ.

Ba điều đã chọn có chủ đích:

**Chạy lần lượt, không bắn cùng lúc.** Mỗi việc có thể mất vài phút và tốn token
thật. Mười việc bắn một lúc là mười lần gọi model song song, dễ đụng hạn mức nhà
cung cấp rồi hỏng cả mẻ. Chạy lần lượt chậm hơn nhưng đọc được tiến độ và dừng
được giữa chừng.

**Một việc hỏng vẫn chạy tiếp.** Hỏng ở việc thứ ba không có nghĩa việc thứ tư
cũng hỏng. Cuối mẻ báo đúng *"Xong 1/3 việc · 2 hỏng"*, không gộp thành một chữ
"xong".

**Nút Dừng chỉ chặn việc CHƯA chạy.** Việc đang chạy không huỷ được — model đã
nhận yêu cầu, tiền đã tiêu. Màn hình nói đúng như vậy chứ không hứa huỷ được.
Những việc bị bỏ ghi rõ *"Đã bỏ vì bấm Dừng"*.

Điều kiện "AI chạy được việc này" nằm ở `lib/chayDuoc.ts`, dùng chung cho cả ô
tích lẫn nút trên từng dòng. Hai chỗ mà hai điều kiện thì người dùng tích được
một việc rồi bấm chạy mới biết nó không chạy được — còn tệ hơn không cho tích.
Hàm đó thuần, có bộ kiểm riêng (`npm run test:chay`), phủ cả sáu lý do từ chối.

## Dịch vụ chat của công ty không thay được bước audit

Dịch vụ chat trên Railway (`ASK_CHAT_URL`) chạy được phần hiểu câu và những
bước làm bằng chữ nghĩa, nhưng **không gọi công cụ** — nó không mở được trang
web. Bước audit nào bắt trích bằng chứng từ dữ liệu công cụ thì app từ chối
chạy qua nó, kèm câu nói rõ chạy bằng gì thì được.

Vì sao từ chối thay vì cứ chạy: chuẩn nghề bắt cột Bằng chứng phải trích nguyên
văn dữ liệu công cụ trả về trong lượt đó. Model không mở được trang mà vẫn bị
bắt nộp bằng chứng thì nó chỉ còn một cách là bịa — tức là vi phạm đúng điều
Luật cứng cấm. Một bản audit bịa nhìn y hệt bản audit thật, nên để nó chạy là
nguy hơn để nó báo lỗi.

Trong chat, khi tiến trình chỉ có trạng thái model mà không có bước tra cứu nào,
màn hình nói thẳng: *"Model không mở trang nào. Sản phẩm dưới đây là suy đoán,
chưa có bằng chứng từ website."* Cảnh báo này đếm **bước tra cứu**, không đếm
tổng số bước — vì dịch vụ chat luôn trả về vài bước trạng thái, nếu đếm tổng thì
đúng ca cần cảnh báo nhất lại im.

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

Nối vào quy trình, chạy trong trình duyệt với vai nhân viên:

- 7 migration và seed trên DB trắng: sạch.
- Mở việc → danh sách 12 bước nạp đủ; chưa gắn bước thì nói rõ vì sao cần gắn.
- Gắn bước «1.4 Audit website: 26 hạng mục» → lời nhắc dựng ra 1.168 ký tự, có
  tên bước, có ngưỡng thật ("Title 50-60 ký tự"), có 2 luật đã rút của đúng bước
  đó, **không** kèm Chỉ dẫn chi tiết.
- Nút Chép bỏ đúng nội dung ấy vào clipboard — đã đọc lại clipboard để kiểm.
- Nộp bài → vào `ket_qua_model` kèm `viec_id` và `chuan_ma` đúng.
- Chạy quét → quay lại việc: «Chưa đạt · 55/100», mức «Nặng», trích đúng đoạn
  sai, câu «Sửa thành: Chưa kiểm được: cần GSC».
- Mở lại việc thì bước đã gắn vẫn được nhớ.
- Nền tối và 390px: không tràn ngang.

## Chỗ chưa làm

- **Chưa có PageSpeed và Google Search Console.** Hai thứ này cần khoá riêng
  (PageSpeed Insights API key, và OAuth cho GSC). Chừng nào chưa nối, mọi hạng
  mục về tốc độ và số liệu tìm kiếm đều ra «Chưa kiểm được» — đúng chuẩn, nhưng
  nghĩa là bảng 26 hạng mục chưa chấm hết được bằng máy.
- **Chưa có công cụ bản đồ link** (`ban_do_link`): tìm 404 và độ sâu click phải
  crawl nhiều trang, tốn thời gian và băng thông, nên em chưa làm. Model hiện
  chỉ tải được những URL nó đoán hoặc anh chỉ.
- **5 skill content chưa nạp được**, vì chúng tham chiếu `tieu-chuan/*.md` không
  có trong máy. Nạp checklist mà không có nội dung mã KT-xx, VTN-xx thì Claude
  sẽ tự bịa ra KT-07 nói gì rồi chấm theo cái bịa đó — tệ hơn là không nạp.
- Chưa có màn soạn `chuan_skill` trên giao diện. Hiện nạp bằng `npm run nap-chuan`.
- Các skill content (`viet-bai`, `viet-brief`, `bo-lsi`, `phan-nhom-tu-khoa`,
  `qc-content-tieu-chuan`) **chưa nạp**: chúng trỏ tới `tieu-chuan/ky-thuat-viet-bai.md`,
  `tieu-chuan/van-tu-nhien.md`, `tieu-chuan/html-ngu-nghia-bo-cuc-blog.md` (các mã
  KT-xx, VTN-xx, H-xx, B-xx) mà **những file đó không có trong máy này**. Nạp
  checklist mà thiếu nội dung các mã thì Claude sẽ tự đoán KT-07 nói gì rồi chấm
  theo cái nó đoán — tệ hơn là không nạp. Anh gửi 3 file tiêu chuẩn đó thì em nạp
  được ngay.

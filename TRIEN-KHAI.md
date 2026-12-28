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

Chạy cả 15 file trong `supabase/migrations/` theo thứ tự. **Đừng chạy
`supabase/tests/shim_auth.sql`** — file đó chỉ dành cho máy chạy thử, đưa lên
Supabase thật là hỏng phần xác thực.

## 2b. Deploy hàm agent (bắt buộc, nếu muốn chat hiểu câu)

Chat chỉ gọi được model khi hàm `agent` đã nằm trên Supabase. Chưa deploy thì
app lui về bộ luật, chỉ hiểu vài mẫu câu quen.

Dùng OpenAI. **Ghim `--remote` vào đúng mã dự án app đang gọi** — xem mục
"Coi chừng deploy nhầm dự án" bên dưới:

```bash
npx supabase secrets set OPENAI_API_KEY=sk-proj-... --remote=hqrglhgilnhfjtytquav
```

```bash
npx supabase secrets set NHA_CUNG_CAP=openai --remote=hqrglhgilnhfjtytquav
```

Hai biến không bắt buộc: `OPENAI_MODEL` (bỏ trống thì `gpt-4o-mini`) và
`OPENAI_BASE_URL` (chỉ cần khi dùng Azure OpenAI hoặc cổng trung gian).

```bash
npx supabase functions deploy agent --use-api --remote=hqrglhgilnhfjtytquav
```

`--use-api` để Supabase tự gói hàm trên máy chủ, khỏi cần Docker dưới máy.

Muốn chat đọc được tài liệu Google Drive thì deploy thêm hàm này:

```bash
npx supabase functions deploy doc-drive --use-api --remote=hqrglhgilnhfjtytquav
```

Và deploy lại hàm agent sau khi kéo nhánh mới — bản mới đọc thêm hạn mức
OpenAI từ header của chính lần gọi, để màn **Hạn mức AI** có số thật:

```bash
npx supabase functions deploy agent --use-api --remote=hqrglhgilnhfjtytquav
```

Soát xem hàm đã lên chưa — phải thấy cả `agent` và `doc-drive` trong danh sách:

```bash
npx supabase functions list --remote=hqrglhgilnhfjtytquav
```

Phải deploy **cả bốn** hàm, không chỉ `agent`:

```bash
npx supabase functions deploy agent doc-drive lam-viec kaizen --use-api --remote=hqrglhgilnhfjtytquav
```

`lam-viec` là hàm chạy việc bằng AI; thiếu nó thì nút Chạy ở Bảng việc không
làm gì. `kaizen` là hàm nạp bài học.

### Lỗi "Failed to send a request to the Edge Function"

Câu này nghĩa là **trình duyệt không với tới hàm**. Nó KHÔNG liên quan gì tới
OAuth hay quyền Google. Có hai bệnh, và chúng giống hệt nhau khi nhìn từ app:

**Một — hàm chưa deploy.** Soát bằng `functions list` ở trên.

**Hai — hàm deploy rồi nhưng CORS chặn.** Bệnh này khó hơn hẳn: gọi hàm bằng
`curl` thì chạy ngon, chỉ riêng trình duyệt là không vào được. Nguyên nhân từng
gặp: hàm khai `Access-Control-Allow-Headers` thiếu `x-client-info`, mà
supabase-js gắn header đó vào mọi yêu cầu — nên trình duyệt hỏi trước rồi chặn
luôn. Đã sửa ở `supabase/functions/_shared/cors.ts`: preflight phản chiếu đúng
danh sách header được hỏi. **Phải deploy lại cả bốn hàm thì mới ăn.**

Soát bằng lệnh này — kết quả phải có `x-client-info`:

```bash
curl -s -D - -o /dev/null -X OPTIONS https://hqrglhgilnhfjtytquav.supabase.co/functions/v1/agent -H "Access-Control-Request-Headers: authorization, content-type, apikey, x-client-info" -H "Access-Control-Request-Method: POST" | grep -i allow-headers
```

Hàm doc-drive chỉ đọc tài liệu đã mở quyền **Bất kỳ ai có đường liên kết**. Tài liệu riêng
tư thì Google trả về trang đăng nhập; app nhận ra và báo "chưa mở quyền" chứ
không đưa trang đó cho AI đọc.

Màn **Máy agent** trong app dựng sẵn đúng mấy lệnh này, đã ghim sẵn mã dự án từ những gì anh gõ,
rồi có nút **Thử kết nối** gọi thật hàm agent.

### Từ số 0 trên Windows (chưa có repo dưới máy)

Lỗi `not a git repository` nghĩa là thư mục đang đứng chưa phải bản sao repo.
Làm lần lượt trong **PowerShell**:

Kiểm có Git chưa (chưa có thì tải ở https://git-scm.com/download/win rồi mở
lại PowerShell):

```powershell
git --version
```

Về thư mục muốn chứa mã, rồi tải repo về:

```powershell
cd $HOME\Documents
```

```powershell
git clone https://github.com/hailamday259-cmyk/WorkspaceASK.git
```

Repo để riêng tư nên Git sẽ mở trình duyệt đòi đăng nhập GitHub — đăng nhập
bằng tài khoản `hailamday259-cmyk`.

Vào trong thư mục vừa tải, rồi chuyển sang nhánh đang làm:

```powershell
cd WorkspaceASK
```

```powershell
git checkout claude/charming-feynman-xot737
```

Soát xem đã đúng chỗ chưa — phải thấy đường dẫn hiện ra:

```powershell
dir supabase\functions\agent\index.ts
```

Thấy rồi thì chạy ba lệnh ở mục 2b. **Những lần sau** chỉ cần `cd` về thư mục
này rồi `git pull`, không clone lại.

### Địa chỉ link trong thư: Site URL và Redirect URLs

Làm bước này **trước khi mời ai**. Bỏ qua thì link trong thư mời dẫn về
`http://localhost:3000` — địa chỉ mặc định của Supabase, không phải app —
và người nhận thấy "This site can't be reached".

Vào https://supabase.com/dashboard → dự án → **Authentication → URL
Configuration**, rồi khai hai ô:

| Ô | Điền gì |
|---|---|
| **Site URL** | Địa chỉ app đang chạy, ví dụ `https://<tên>.workers.dev`. Đây là nơi Supabase đẩy về khi lời mời không kèm địa chỉ riêng |
| **Redirect URLs** | Thêm chính địa chỉ đó. Supabase chỉ chấp nhận địa chỉ nằm trong danh sách này; không khớp thì nó lẳng lặng quay về Site URL |

Mời từ **Supabase Dashboard → Invite** thì luôn về Site URL, vì màn đó
không gửi kèm địa chỉ nào. Mời từ trang *Người dùng & phân quyền* trong
app thì hàm `moi-nguoi` gửi kèm địa chỉ của chính app — nhưng vẫn phải có
trong Redirect URLs mới được dùng.

**Link mời chỉ dùng được MỘT LẦN.** Bấm lần đầu là Supabase tiêu mã đó,
dù lần ấy có rơi về đúng app hay không. Bấm lại lần hai luôn ra:

    #error=access_denied&error_code=otp_expired

Nên một thư đã bấm hỏng thì **phải mời lại**, không chữa được. App đọc mẩu
băm này và nói thẳng ra ở màn đăng nhập, kèm việc cần làm tiếp.

Một nguyên nhân khác hay gặp: bộ quét thư của Outlook hay Gmail tự mở link
trước người nhận để kiểm an toàn — và thế là tiêu mất mã. Nếu mời ai mà họ
luôn gặp `otp_expired` ngay lần bấm đầu, gần như chắc là do chỗ này.

### Từ số 0 bằng Git Bash

Git Bash đi kèm bộ cài Git cho Windows. Mở bằng cách bấm chuột phải trong
thư mục muốn chứa mã → **Open Git Bash here**.

Bản này dùng được mọi lệnh `bash` trong repo, kể cả `./supabase/dat-khoa.sh`
— thứ PowerShell không chạy được. Nên nếu phải chọn một, chọn Git Bash.

Kiểm có Git và Node chưa (thiếu Node thì tải ở https://nodejs.org):

```bash
git --version && node --version
```

Tải repo về rồi vào đúng nhánh:

```bash
git clone https://github.com/hailamday259-cmyk/WorkspaceASK.git
```

```bash
cd WorkspaceASK && git checkout claude/charming-feynman-xot737
```

Soát đã đứng đúng chỗ chưa — phải thấy đường dẫn hiện ra:

```bash
ls supabase/functions/agent/index.ts
```

Đăng nhập Supabase CLI. Lệnh này in ra một mã rồi mở trình duyệt để xác thực:

```bash
npx supabase login
```

> Nếu cửa sổ đứng im không nhận phím, đó là tật của Git Bash với lệnh hỏi đáp.
> Thêm `winpty` ở đầu: `winpty npx supabase login`. Cách này dùng được cho mọi
> lệnh hỏi đáp khác, kể cả `./supabase/dat-khoa.sh`.

Chạy migration, rồi vào **Settings → API → Reload schema** trên Supabase:

```bash
npx supabase db push --remote=hqrglhgilnhfjtytquav
```

Deploy cả năm hàm Edge:

```bash
npx supabase functions deploy agent doc-drive lam-viec kaizen soan-lich --use-api --remote=hqrglhgilnhfjtytquav
```

Đặt khoá AI. Script này đọc khoá mà không hiện lên màn hình và không lưu vào
`~/.bash_history` — đừng gõ thẳng khoá vào terminal:

```bash
./supabase/dat-khoa.sh
```

Soát lại xem migration đã khớp hết chưa:

```bash
npx supabase migration list --remote=hqrglhgilnhfjtytquav
```

**Những lần sau** chỉ cần `cd` về thư mục này rồi `git pull`, không clone lại.

### Lỗi "no such file or directory: supabase/functions/agent/index.ts"

Lệnh deploy đọc đường dẫn **tính từ thư mục đang đứng**, nên câu này nghĩa là
cửa sổ dòng lệnh đang không ở thư mục dự án. Kiểm bằng:

```bash
ls supabase/functions/agent/index.ts
```

Không thấy thì `cd` về thư mục chứa repo rồi chạy lại. Chưa tải repo về máy
thì:

```bash
git clone https://github.com/hailamday259-cmyk/WorkspaceASK.git && cd WorkspaceASK
```

Đã có repo rồi thì vẫn phải **kéo nhánh mới nhất về**, không thì deploy đúng
bản cũ mà cứ tưởng đã cập nhật:

```bash
git fetch origin && git checkout claude/charming-feynman-xot737 && git pull
```

`WARNING: Docker is not running` chỉ là lời nhắc cho phần chạy Supabase dưới
máy; deploy lên Supabase thật không cần Docker.

### Coi chừng deploy nhầm dự án

Lệnh deploy hỏi `Deploy 1 Function on project <tên> (<mã>)`. **Mã đó phải
trùng với mã trong `VITE_SUPABASE_URL` của app.** Deploy sang dự án khác thì
lệnh báo thành công mà app vẫn không thấy hàm đâu, vì nó gọi sang dự án kia.
Xem app đang trỏ vào đâu:

```bash
npx supabase projects list
```

Cờ ghim dự án của Supabase CLI là `--remote=<mã>`, **không phải**
`--project-ref` (đã soát bằng `supabase functions deploy --help`).
`--project-ref` chỉ dùng cho lệnh `link`:

```bash
npx supabase link --project-ref <mã-dự-án-app-đang-dùng>
```

Ghim `--remote` vào từng lệnh thì khỏi phụ thuộc máy đang link vào đâu.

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
| `BO_CHAY_URL` / `BO_CHAY_KHOA` | Supabase secret — xem phần «Bộ chạy riêng» |
| `ASK_CHAT_URL` / `ASK_CHAT_MAT_KHAU` | Supabase secret — xem phần «Dịch vụ chat của công ty» |
| `CORS_ORIGIN` | Supabase secret — xem bước 8 |
| Secret key (`sb_secret_...`) | **không khai ở đâu cả** trong app |

Khoá API khai ở Cloudflare là nó vào bundle trình duyệt, ai mở DevTools cũng
đọc được và tiêu tiền của anh. Nó phải nằm ở Supabase, nơi chỉ máy chủ đọc.

Bấm **Save and Deploy**. Xong, anh có một địa chỉ dạng
`workspaceask.pages.dev`.

## 4b. Bộ chạy riêng (Railway hoặc máy chủ khác)

Nếu công ty đã có một máy chủ tự chạy việc — dựng trên Railway chẳng hạn — thì
app gọi sang đó thay vì tự gọi model. Chọn **một** trong hai cách:

### Cách A — máy chủ của anh nói đúng giọng OpenAI

Nếu nó chỉ là một lớp trung chuyển, nhận y hệt `POST /v1/chat/completions` của
OpenAI, thì **không cần sửa code gì cả**. Chỉ cần trỏ lại địa chỉ:

```bash
supabase secrets set OPENAI_BASE_URL=https://ten-cua-anh.up.railway.app/v1
supabase secrets set OPENAI_API_KEY=<khoá máy chủ đó đòi>
supabase functions deploy lam-viec
```

App vẫn tự cầm vòng lặp công cụ, nên **rào "chỉ được mở đúng tên miền đã khai"
vẫn còn nguyên**.

### Cách B — máy chủ của anh tự chạy cả việc

Nếu nó nhận một việc rồi tự gọi model, tự tải trang, rồi trả về tiến trình và
sản phẩm:

```bash
supabase secrets set BO_CHAY_URL=https://ten-cua-anh.up.railway.app/chay
supabase secrets set BO_CHAY_KHOA=<khoá, nếu máy chủ đòi>
supabase functions deploy lam-viec
```

Có `BO_CHAY_URL` là app tự ưu tiên dùng nó. Muốn ép rõ: `NHA_CUNG_CAP=bo_chay`.

**App gửi sang** (`POST`, `authorization: Bearer <BO_CHAY_KHOA>` nếu có đặt):

```json
{
  "viec_id": "uuid của việc",
  "ten_viec": "Audit technical onsite",
  "chuan_ma": "cn_technical_crawl_audit",
  "ten_mien": "vi-du.com",
  "he_thong": "toàn bộ lời nhắc chuẩn nghề, đã ghép sẵn",
  "dau_vao": "mô tả việc"
}
```

**App chờ nhận về** (HTTP 200, JSON). Bắt buộc có sản phẩm; tiến trình thì nên có:

```json
{
  "san_pham": "bảng audit model vừa làm",
  "mo_hinh": "gpt-4o-mini",
  "ton": { "vao": 4210, "ra": 318 },
  "tien_trinh": [
    { "cong_cu": "tai_trang",
      "tham_so": { "url": "https://vi-du.com/" },
      "tom_tat": "mã 200, 376 ký tự", "hong": false, "giay": 1.5 }
  ]
}
```

App đọc rộng tay, nên tên trường kiểu Anh cũng được:

| Ý | Tên app chấp nhận |
|---|---|
| sản phẩm | `san_pham`, `dau_ra`, `ket_qua`, `output`, `content`, `text`, `result`, hoặc cả khối `choices[0].message.content` kiểu OpenAI |
| tiến trình | `tien_trinh`, `buoc`, `steps`, `trace`, `progress`, `events` |
| tên công cụ | `cong_cu`, `tool`, `tool_name`, `name`, `buoc` |
| tham số | `tham_so`, `input`, `arguments`, `args`, `params` |
| tóm tắt | `tom_tat`, `summary`, `ket_qua`, `result`, `output`, `message` |
| bước hỏng | `hong: true`, `ok: false`, `success: false`, `status: "error"`, hoặc có `loi`/`error` |
| thời gian | `giay`, `seconds`, `duration` — hoặc `ms`, `duration_ms` |
| token | `ton: {vao, ra}` hoặc `usage: {prompt_tokens, completion_tokens}` |
| mô hình | `mo_hinh`, `model`, `engine` |

Không có trường nào trong số đó thì app **không bịa**: thiếu sản phẩm là báo
lỗi, thiếu tiến trình thì màn hình nói thẳng *"Model không mở trang nào. Sản
phẩm dưới đây là suy đoán."*

### Thử trước khi deploy

```bash
BO_CHAY_URL=https://ten-cua-anh.up.railway.app/chay BO_CHAY_KHOA=... npm run thu-bo-chay
```

Lệnh này gửi đúng gói tin trên, rồi nói thẳng: gọi tới được không, app đọc được
sản phẩm và tiến trình không, thiếu trường nào. Nó dùng **chính bộ đọc** mà hàm
`lam-viec` dùng, nên xanh ở đây là chạy được thật.

### Điều phải biết trước khi chọn cách B

Rào *"chỉ được mở đúng tên miền đã khai"* nằm trong `_shared/web.ts`, và nó chỉ
chạy khi **app tự cầm vòng lặp công cụ**. Chạy theo cách B thì máy chủ của anh
tự tải trang, nên rào đó là **việc của máy chủ đó**, app này không bảo đảm được.
App vẫn gửi `ten_mien` sang để bên kia tự chặn — nhưng chặn hay không là do bên
kia viết.

Ngoài ra app bắt `BO_CHAY_URL` phải là `https` (trừ `localhost` khi kiểm thử) và
từ chối địa chỉ mạng nội bộ.

## 4c. Dịch vụ chat của công ty trên Railway

Đây là dịch vụ `ask-working-status-agent-ai` — trang «Thử kết nối AI». App nối
được vào nó, nhưng **chỉ cho một việc**, và cần hiểu rõ vì sao.

### Nó làm được gì và không làm được gì

Dịch vụ này là một cửa chat: gửi câu sang, nó gọi OpenAI rồi trả chữ về theo
luồng, kèm trạng thái `received → thinking → writing → done`.

**Nó không gọi công cụ.** Không mở được trang web, không đọc được `robots.txt`.
Đó chính là lý do trong ảnh anh gửi, model trả lời *"Mình không thể truy cập
trực tiếp website theo thời gian thực từ đây"*.

Nên:

| Việc | Qua dịch vụ chat | Ghi chú |
|---|---|---|
| Hiểu câu tiếng Việt trong chat thành ý định | **Được** | Không cần công cụ. Đây là chỗ nó có giá trị nhất. |
| Bước làm bằng chữ nghĩa thuần (`v62_2_3_plan_tong_the`) | **Được** | Không bắt trích bằng chứng. |
| Bước audit, onpage, technical | **App từ chối** | Chuẩn bắt trích bằng chứng từ dữ liệu công cụ. Không mở được trang thì model chỉ còn cách bịa — đúng điều Luật cứng cấm. |

Việc chặn nằm ở `canCongCu()` trong `_shared/askChat.ts`: nó đọc chính lời
chuẩn, tìm các dấu hiệu «dữ liệu công cụ», «bằng chứng», «mã HTTP»,
«robots.txt», «sitemap.xml». Không chép tay danh sách mã bước, vì nạp thêm skill
là danh sách chép tay lạc hậu ngay — mà lạc hậu kiểu im lặng.

### Khai

```bash
supabase secrets set ASK_CHAT_URL=https://ask-working-status-agent-ai-production.up.railway.app
supabase secrets set ASK_CHAT_MAT_KHAU=<mật khẩu ứng dụng>
supabase functions deploy agent
supabase functions deploy lam-viec
```

Địa chỉ **không** kèm `/api/chat` — app tự ghép. Mật khẩu là cái gõ vào ô "Mật
khẩu ứng dụng" trên trang đó, đi trong header `x-app-password`.

### Thử trước khi deploy

```bash
ASK_CHAT_URL=https://ask-working-status-agent-ai-production.up.railway.app \
ASK_CHAT_MAT_KHAU=<mật khẩu> npm run thu-ask-chat
```

Lệnh này gọi hai lần: một câu thường để xem đường truyền và luồng SSE có ổn
không, rồi ba câu giao việc tiếng Việt để xem nó có dựng được JSON ý định đúng
khuôn không. Mật khẩu chỉ nằm trong biến môi trường của phiên đó, không ghi ra
file nào.

Dịch vụ không có structured output, nên app phải xin JSON bằng lời rồi tự moi
ra (`moiJSON`) và tự kiểm (`kiemYDinh`). Model trả lời sai khuôn thì thành
"không hiểu" rồi app lui về bộ luật — chat vẫn chạy, chỉ là hiểu kém hơn. Nó
không bao giờ thành dữ liệu rác.

### Thứ tự app chọn bên

`NHA_CUNG_CAP` ép một bên: `bo_chay`, `ask_chat`, `claude`, `openai`. Không ép
thì app tự chọn theo thứ tự: bộ chạy riêng → OpenAI → Claude → dịch vụ chat.
Dịch vụ chat đứng cuối vì nó không có công cụ.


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

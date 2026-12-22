# Chèn API key ở đâu

**Một chỗ duy nhất: secret của Supabase.** Không phải file nào trong repo.

```bash
./supabase/dat-khoa.sh
```

Script hỏi anh dùng Claude hay OpenAI, rồi đọc khoá **không hiện lên màn hình**
và không lưu vào đâu cả. Gõ thẳng `supabase secrets set ...` cũng được, nhưng
khoá sẽ nằm lại trong `~/.bash_history`.

Xong thì triển khai lại hàm để nó nhận khoá:

```bash
supabase functions deploy agent
```

Kiểm: vào màn Chat, gõ một câu, xem dòng chữ nhỏ dưới câu trả lời. Hiện
"Hiểu bằng Claude" hoặc "Hiểu bằng OpenAI" là xong. Còn hiện "Hiểu bằng bộ
luật" nghĩa là hàm chưa nhận được khoá.

## Chỗ KHÔNG được đặt khoá

| Chỗ | Vì sao không |
|---|---|
| `.env`, `.env.local` | Vite nhét mọi biến `VITE_*` thẳng vào bundle |
| bất kỳ file nào trong `src/` | bundle trình duyệt, ai mở DevTools cũng đọc được |
| commit vào git | lộ vĩnh viễn, kể cả sau khi xoá, vì git giữ lịch sử |

Khoá vào bundle trình duyệt là **ai cũng lấy được và tiêu tiền của anh**. Không
có cách nào giấu nó ở phía trình duyệt — mã có rối đến đâu thì trình duyệt vẫn
phải đọc được khoá để gửi đi, nên người ta cũng đọc được.

Có lưới an toàn: `npm run soat-khoa` quét toàn bộ file đã vào git và dừng lại
nếu thấy khoá. Chạy trước khi commit.

## Nếu khoá đã lộ

**Thu hồi ngay, đừng xoá rồi thôi.** Khoá đã dán vào chat, vào git, hay vào
file chia sẻ thì coi như người khác đã có.

- OpenAI: https://platform.openai.com/api-keys — bấm Revoke, tạo khoá mới
- Anthropic: https://console.anthropic.com/settings/keys — bấm Delete, tạo mới

Rồi đặt hạn mức chi tiêu, để nếu có lộ lần nữa thì thiệt hại có trần.

## Dùng nhà cung cấp nào

Hàm nhận cả hai. Có khoá nào thì dùng khoá đó; có cả hai thì mặc định Claude.
Ép một bên:

```bash
supabase secrets set NHA_CUNG_CAP=openai
```

Đổi mô hình mà không phải sửa code:

```bash
supabase secrets set ANTHROPIC_MODEL=claude-haiku-5-5
```

```bash
supabase secrets set OPENAI_MODEL=gpt-4o
```

**Lưu ý thật:** em viết code theo tên mô hình đang biết, nhưng không kiểm tra
được tài khoản của anh có quyền dùng mô hình nào. Nếu hàm báo lỗi gọi dịch vụ,
xem log (`supabase functions logs agent`) — thường là tên mô hình không đúng với
tài khoản, đổi bằng lệnh trên là xong.

## Chi phí

Một câu giao việc tốn chừng 900 token vào và 180 ra.

| Mô hình | Một câu | 2.000 câu/tháng |
|---|---|---|
| `claude-opus-5-6` (mặc định) | ~$0.007 | ~$14 |
| `claude-sonnet-5-6` | ~$0.004 | ~$7 |
| `claude-haiku-5-5` | ~$0.0002 | ~$0.4 |

Hiểu một câu giao việc không khó, nên Haiku nhiều khả năng đủ dùng. Nên đặt hạn
mức chi tiêu trước khi mở cho cả công ty.

## App vẫn chạy khi chưa có khoá

Không có khoá nào, hàm trả 503 và app **lui về bộ luật** trong
`src/lib/agent/docTiengViet.ts`. Bộ luật hiểu các câu hay gặp (giao việc, xếp
lại lịch, báo nghỉ) và nói rõ với người dùng là câu được đọc bằng luật. Không
im lặng hỏng, không giả vờ hiểu.

## Hàm này làm gì và không làm gì

**Chỉ hiểu câu.** Nó không đọc, không ghi bảng nào, không xếp lịch, không duyệt
gì. Việc xếp và ghi do client làm dưới quyền của chính người dùng, nên RLS vẫn
là lớp chặn thật. Nó cũng chặn người chưa đăng nhập, để không ai đốt credit được.

Structured output bảo đảm JSON **đúng hình dạng**, không bảo đảm **nội dung hợp
lý**: ngày có thể là "thứ hai", số lượng có thể là -5. Client còn kiểm lại bằng
`kiemYDinh()` trước khi dùng, và lớp kiểm đó có test riêng chạy với dữ liệu rác.

## Lược đồ dùng chung

`_shared/yDinh.ts` được **sinh tự động** từ `src/lib/agent/yDinh.ts`. Deno không
nhập được từ `src/`, mà lược đồ phải khớp hệt hai bên. Sửa ở `src/`, rồi:

```bash
npm run sync:agent
```

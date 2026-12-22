# Edge Function `agent`

Dịch câu tiếng Việt thành ý định có cấu trúc, bằng Claude.

## Vì sao phải có hàm này thay vì gọi thẳng từ trình duyệt

Khoá API Anthropic là bí mật. Mọi thứ nằm trong bundle trình duyệt đều đọc
được — ai mở DevTools cũng lấy được khoá và tiêu tiền của công ty. Khoá chỉ
nằm trong secret của Supabase, không bao giờ gửi về client.

Hàm này **chỉ hiểu câu**. Nó không đọc, không ghi bảng nào, không xếp lịch,
không duyệt gì. Việc xếp và ghi do client làm dưới quyền của chính người dùng,
nên RLS vẫn là lớp chặn thật.

## Triển khai

```bash
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
```

```bash
supabase functions deploy agent
```

Lấy khoá: đăng nhập Claude Console rồi tạo API key. Nếu làm trên máy riêng,
`ant auth login` cũng được, nhưng Edge Function chạy trên máy chủ Supabase nên
ở đây cần API key.

## App vẫn chạy khi chưa có khoá

Thiếu `ANTHROPIC_API_KEY`, hàm trả 503 kèm `chua_cau_hinh: true`, và app **lui
về bộ luật** trong `src/lib/agent/docTiengViet.ts`. Bộ luật hiểu các câu hay
gặp (giao việc, xếp lại lịch, báo nghỉ) và nói rõ với người dùng là câu được
đọc bằng luật. Không có chuyện im lặng hỏng.

## Chi phí

Mặc định `claude-opus-5-6`. Một câu giao việc tốn khoảng 900 token vào và 180
ra, tức chừng **$0.007 một câu** — 2.000 câu một tháng vào khoảng **$14**.
Lời hệ thống được cache nên các lượt sau rẻ hơn phần đó.

Muốn rẻ hơn nữa thì đặt biến môi trường, không phải sửa code:

```bash
supabase secrets set ANTHROPIC_MODEL=claude-sonnet-5-6   # rẻ hơn khoảng 2 lần
supabase secrets set ANTHROPIC_MODEL=claude-haiku-5-5    # rẻ hơn khoảng 20 lần
```

Việc hiểu một câu giao việc không khó, nên Haiku nhiều khả năng đủ dùng — nhưng
đó là lựa chọn của anh, không phải của code. Nên đặt hạn mức chi tiêu trong
Claude Console trước khi mở cho cả công ty dùng.

## Lược đồ dùng chung

`_shared/yDinh.ts` được **sinh tự động** từ `src/lib/agent/yDinh.ts`. Deno
không nhập được từ `src/`, mà lược đồ phải khớp hệt hai bên, nếu không Claude
trả về một hình dạng mà app không đọc được. Sửa ở `src/`, rồi:

```bash
npm run sync:agent
```

## Cái mà hàm này KHÔNG bảo đảm

Structured output bảo đảm JSON **đúng hình dạng**, không bảo đảm **nội dung
hợp lý**: ngày có thể là "thứ hai", số lượng có thể là -5, tên việc có thể
rỗng. Client còn kiểm lại bằng `kiemYDinh()` trước khi dùng. Lớp kiểm đó có
test riêng, chạy với dữ liệu rác cố ý.

# Lỗi `type ... already exists` khi chạy `supabase db push`

## Chuyện gì xảy ra

CLI chỉ nhìn **một bảng sổ** trên Supabase —
`supabase_migrations.schema_migrations` — để biết migration nào đã chạy.

Các bản 0009–0012 trước đây được **dán tay vào SQL Editor**. Bảng và kiểu dữ
liệu vào thật, nhưng sổ không ghi gì, nên sổ vẫn dừng ở 0008. `db push` nhìn
sổ, tưởng 0009 chưa chạy, chạy lại từ dòng đầu, và đụng
`type "trang_thai_khach" already exists`.

**Không có gì hỏng.** Dữ liệu nguyên vẹn. Chỉ là sổ lệch với thực tế.

## Cách sửa

Dùng lệnh của chính CLI, đừng tự ghi vào bảng sổ bằng SQL: bảng đó có thể có
cột bắt buộc mà câu INSERT viết tay không điền, và khi ấy nó lặng lẽ không
ghi được gì.

    npx supabase migration repair --status applied 0009 0010 0011 --remote=hqrglhgilnhfjtytquav
    npx supabase db push --remote=hqrglhgilnhfjtytquav

Ba bản 0009–0011 chắc chắn đã chạy rồi: bảng `khach_hang`, `muc_ho_so` (11
dòng) và `agent` (20 dòng) đều đã soi thấy trên dự án thật.

**Còn 0012** thì chưa rõ. Cứ để `db push` chạy nó:

- Chạy trót lọt → xong, 0012 vốn chưa chạy, giờ đã chạy.
- Lại báo `already exists` ở 0012 → nghĩa là nó cũng đã dán tay rồi, vá nốt:

      npx supabase migration repair --status applied 0012 --remote=hqrglhgilnhfjtytquav
      npx supabase db push --remote=hqrglhgilnhfjtytquav

## Kiểm lại

    npx supabase migration list --remote=hqrglhgilnhfjtytquav

Cột Local và cột Remote phải khớp nhau từ 0001 đến 0013.

## Để khỏi dính lại

Trộn hai cách là nguồn gốc của lỗi này. Chọn một đường rồi đi hẳn:

- luôn `supabase db push`; **hoặc**
- dán tay thì chạy luôn `supabase migration repair --status applied <số>`
  ngay sau đó, đừng để sang hôm sau mới nhớ.

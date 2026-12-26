-- Vá lỗ quyền: quản trị và quản lý KHÔNG ghi nổi việc chưa gắn dự án, trong
-- khi nhân viên thì ghi được.
--
-- Lỗi người dùng gặp, nguyên văn:
--   new row violates row-level security policy for table "viec"
-- xảy ra khi bấm "Xác nhận và gửi duyệt" cho một lịch do AI soạn từ một bản
-- kế hoạch dán vào chat mà không nêu tên dự án nào.
--
-- Đối chiếu ba chính sách cũ của bảng viec thì thấy chúng mâu thuẫn nhau:
--
--   viec_doc            du_an_id is null OR o_trong_du_an(...)   -> AI CŨNG ĐỌC ĐƯỢC việc
--                                                                   không gắn dự án
--   viec_nhan_vien_tao  du_an_id is null OR o_trong_du_an(...)   -> nhân viên TẠO ĐƯỢC
--   viec_ghi_quan_ly    du_an_id is not null AND quan_ly_du_an() -> quản trị, quản lý KHÔNG
--
-- Nghĩa là vai trò thấp nhất làm được việc mà vai trò cao nhất không làm
-- được. Cột du_an_id vốn cho phép rỗng, và chính sách đọc đã tính đến việc
-- rỗng, nên đây là chỗ sót khi viết chính sách ghi chứ không phải chủ ý.
--
-- Đã dựng lại đúng lỗi trên Postgres có RLS: cùng một tài khoản quản trị,
-- cùng một giao dịch, gắn dự án thì ghi được, bỏ trống thì bị chặn.
--
-- Vá bằng cách thêm chính sách cho đúng khoảng trống đó, KHÔNG nới hai
-- chính sách cũ: việc có dự án vẫn phải qua quan_ly_du_an() như trước.
--
-- Lưu ý một hệ quả có thật: quản lý giờ gỡ được một việc ra khỏi dự án mình
-- quản (đặt du_an_id về rỗng). Chấp nhận được, vì họ vốn đã xoá được việc
-- đó, nhưng ghi ra đây để lần sau không ai tưởng là lỗi.

create policy viec_ghi_khong_du_an on viec for all
  using      (du_an_id is null and auth_vai_tro() in ('quan_tri', 'quan_ly'))
  with check (du_an_id is null and auth_vai_tro() in ('quan_tri', 'quan_ly'));

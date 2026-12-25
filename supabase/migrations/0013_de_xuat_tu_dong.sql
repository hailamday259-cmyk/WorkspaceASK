-- Đề xuất do lượt chạy tự động soạn ra.
--
-- Trước đây bảng de_xuat_lich chỉ chở việc XẾP LẠI việc đã có: mỗi dòng
-- bắt buộc có viec_id, và hàm duyệt chạy UPDATE theo id đó. Lượt soạn tự
-- động thì ngược lại — nó đề xuất việc MỚI, chưa có id nào cả.
--
-- Ba thay đổi, không cái nào phá dữ liệu cũ:

-- 1. Lượt chạy theo lịch không có ai đăng nhập, nên không có người yêu cầu.
--    Trước đây cột này NOT NULL, buộc phải mượn id của một người thật —
--    nhìn vào bảng sẽ tưởng người đó đề xuất, đổ oan cho họ.
alter table de_xuat_lich alter column nguoi_yeu_cau_id drop not null;

-- 2. Nguồn của đề xuất. Người duyệt cần biết ngay cái này do người gõ hay
--    do máy soạn lúc 2 giờ sáng — hai thứ đáng tin khác nhau.
alter table de_xuat_lich
  add column if not exists nguon text not null default 'chat'
    check (nguon in ('chat', 'tu_dong'));

-- 3. Skill đã dùng để soạn. Người dùng đặt luật: mọi model phải đọc qua
--    skill, và phải nói ra đã dùng skill nào. Không ghi lại thì không ai
--    kiểm được luật ấy có được giữ hay không, và cũng không truy được một
--    đề xuất tồi là do skill nào.
alter table de_xuat_lich
  add column if not exists chuan_ma text[] not null default '{}';

-- 4. Model nào soạn, để đối chiếu chất lượng giữa các bên.
alter table de_xuat_lich
  add column if not exists mo_hinh text;

comment on column de_xuat_lich.nguon is
  'chat = người gõ trong khung chat; tu_dong = lượt soạn theo lịch';
comment on column de_xuat_lich.chuan_ma is
  'Mã các skill model đã đọc trước khi soạn. Rỗng = chưa qua skill nào.';

-- Đọc: trước đây chỉ thấy đề xuất của chính mình, hoặc thấy hết nếu là
-- quản trị/quản lý. Đề xuất tự động không có người yêu cầu nên vế đầu
-- không bao giờ đúng với nó — vế sau vẫn cho quản trị và quản lý thấy,
-- đúng như mong muốn: chỉ người duyệt được mới cần thấy.
-- Không cần sửa chính sách nào.

-- Chỉ số cho màn duyệt lọc theo nguồn.
create index if not exists de_xuat_nguon_idx
  on de_xuat_lich (nguon, tao_luc desc)
  where trang_thai = 'cho_duyet';

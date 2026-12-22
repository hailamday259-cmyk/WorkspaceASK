-- Lát cắt theo ngày của một việc.
--
-- Vì sao cần bảng này: bảng viec chỉ lưu bat_dau và han. Từ hai cột đó KHÔNG
-- dựng lại được số giờ mỗi ngày — một việc 8 giờ trải từ 29/12 đến 30/12 có
-- thể là 6+2, 4+4, hay 2+6, và nếu giữa đó có ngày lễ thì còn khác nữa.
-- Thiếu bảng này thì Gantt vẽ được thanh ngang nhưng không vẽ được tải, tức
-- là không trả lời được câu hỏi quan trọng nhất: ai đang quá tải ngày nào.
--
-- Bộ xếp lịch đã tính sẵn các lát này; ở đây chỉ lưu lại khi đề xuất được duyệt.

create table lat_viec (
  viec_id  uuid not null references viec(id) on delete cascade,
  ngay     date not null,
  nguoi_id uuid not null references nguoi(id) on delete cascade,
  gio      numeric(4,2) not null check (gio > 0 and gio <= 24),
  primary key (viec_id, ngay)
);

-- Truy vấn chính của Gantt: tải của một người trong một khoảng ngày.
create index lat_viec_nguoi_ngay_idx on lat_viec (nguoi_id, ngay);
create index lat_viec_ngay_idx on lat_viec (ngay);

alter table lat_viec enable row level security;

-- Thấy lát nào thì đúng bằng thấy việc đó: không mở thêm cửa nào.
-- Dùng lại chính chính sách của bảng viec qua exists, thay vì chép luật sang
-- đây rồi hai bên trôi xa nhau.
create policy lat_doc on lat_viec for select
  using (exists (select 1 from viec v where v.id = lat_viec.viec_id));

create policy lat_ghi on lat_viec for insert
  with check (exists (select 1 from viec v where v.id = lat_viec.viec_id));

create policy lat_xoa on lat_viec for delete
  using (exists (select 1 from viec v where v.id = lat_viec.viec_id));

create policy lat_sua on lat_viec for update
  using (exists (select 1 from viec v where v.id = lat_viec.viec_id))
  with check (exists (select 1 from viec v where v.id = lat_viec.viec_id));

grant select, insert, update, delete on lat_viec to authenticated;
grant select on lat_viec to anon;

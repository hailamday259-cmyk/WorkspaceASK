-- Nối việc với bước chuẩn.
--
-- Không có cột này thì Kaizen soi được sản phẩm nhưng không biết sản phẩm đó
-- thuộc bước nào, nên không biết lấy chuẩn nào ra chấm. Đây là mắt xích giữa
-- lịch làm việc và vòng Kaizen.
--
-- on delete set null: xoá một chuẩn thì việc vẫn còn, chỉ mất liên kết. Không
-- dùng cascade — xoá nhầm một chuẩn mà kéo theo cả việc thì mất dữ liệu thật.

alter table viec
  add column chuan_ma text references chuan_skill(ma) on update cascade on delete set null;

create index viec_chuan_idx on viec (chuan_ma) where chuan_ma is not null;

comment on column viec.chuan_ma is
  'Bước chuẩn mà việc này làm ra sản phẩm. Dùng để lấy đúng chuẩn khi chấm Kaizen và để dựng lời nhắc cho model.';

-- ket_qua_model.viec_id đã có sẵn từ 0006, chỉ thiếu chỉ mục để tra ngược.
create index ket_qua_viec_idx on ket_qua_model (viec_id) where viec_id is not null;

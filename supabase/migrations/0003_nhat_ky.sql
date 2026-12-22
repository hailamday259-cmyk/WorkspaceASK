-- =====================================================================
-- Nhật ký thay đổi
-- Quyền "giám sát" của Quản trị chỉ có nghĩa khi có vết để xem.
-- Trigger chạy security definer nên ghi được vào nhat_ky dù RLS của
-- bảng đó không cho ai insert.
-- =====================================================================

create or replace function ghi_nhat_ky() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_truoc jsonb;
  v_sau jsonb;
begin
  if tg_op = 'DELETE' then
    v_truoc := to_jsonb(old); v_sau := null; v_id := old.id;
  elsif tg_op = 'UPDATE' then
    v_truoc := to_jsonb(old); v_sau := to_jsonb(new); v_id := new.id;
    -- bỏ qua khi không có gì đổi ngoài dấu thời gian
    if v_truoc - 'sua_luc' = v_sau - 'sua_luc' then
      return new;
    end if;
  else
    v_truoc := null; v_sau := to_jsonb(new); v_id := new.id;
  end if;

  insert into nhat_ky (bang, ban_ghi_id, hanh_dong, nguoi_id, boi_agent, truoc, sau)
  values (
    tg_table_name, v_id, tg_op,
    auth.uid(),
    coalesce(current_setting('app.boi_agent', true) = 'true', false),
    v_truoc, v_sau
  );

  if tg_op = 'DELETE' then return old; else return new; end if;
end $$;

create trigger viec_nhat_ky
  after insert or update or delete on viec
  for each row execute function ghi_nhat_ky();

create trigger du_an_nhat_ky
  after insert or update or delete on du_an
  for each row execute function ghi_nhat_ky();

create trigger nguoi_nhat_ky
  after insert or update or delete on nguoi
  for each row execute function ghi_nhat_ky();

create trigger de_xuat_nhat_ky
  after insert or update or delete on de_xuat_lich
  for each row execute function ghi_nhat_ky();

create trigger kpi_thuc_te_nhat_ky
  after insert or update or delete on kpi_thuc_te
  for each row execute function ghi_nhat_ky();

comment on function ghi_nhat_ky() is
  'Edge Function của agent đặt app.boi_agent = true trước khi ghi, để nhật ký phân biệt được việc do agent tạo và việc do người tạo.';

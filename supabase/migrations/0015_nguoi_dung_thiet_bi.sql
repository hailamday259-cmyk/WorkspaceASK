-- Người dùng và thiết bị.
--
-- Hai lỗ hổng trong luồng hiện tại, vá ở đây:
--
-- 1. KHÔNG có gì tạo dòng `nguoi` khi một người đăng ký tài khoản. Họ đăng
--    nhập được vào Supabase Auth nhưng app không tìm thấy hồ sơ, nên màn nào
--    cũng trống và quản trị phải vào SQL editor gõ tay. Nay có trigger.
-- 2. KHÔNG có chỗ nào ghi lại thiết bị đang dùng app, nên không ai biết tài
--    khoản của mình đang mở ở mấy máy, và không thu hồi được máy nào.

-- ------------------------------------------------- tự tạo hồ sơ khi đăng ký

-- auth.users chỉ có trên Supabase thật. Khi chạy kiểm thử lược đồ trên
-- Postgres thuần thì không có schema auth, nên bọc lại thay vì để migration
-- gãy giữa chừng.
do $$
begin
  if to_regclass('auth.users') is null then
    raise notice 'Khong co auth.users — bo qua trigger tao ho so.';
    return;
  end if;

  create or replace function tao_ho_so_nguoi() returns trigger
    language plpgsql security definer set search_path = public as $f$
  begin
    -- Vai trò mặc định là 'chi_xem', KHÔNG phải 'nhan_vien' như mặc định của
    -- cột. Ai đăng ký được thì vào được, nên cho sẵn quyền ghi là mở cửa cho
    -- người lạ tạo việc và sửa dữ liệu. Quản trị nâng vai trò sau, ở màn
    -- Người dùng — một thao tác, và là thao tác có chủ ý.
    insert into public.nguoi (id, email, ho_ten, vai_tro)
    values (
      new.id,
      new.email,
      coalesce(nullif(trim(new.raw_user_meta_data ->> 'ho_ten'), ''), split_part(new.email, '@', 1)),
      'chi_xem'
    )
    on conflict (id) do nothing;
    return new;
  end;
  $f$;

  drop trigger if exists tao_ho_so_khi_dang_ky on auth.users;
  create trigger tao_ho_so_khi_dang_ky
    after insert on auth.users
    for each row execute function tao_ho_so_nguoi();

  -- Vá luôn những người đã đăng ký TRƯỚC khi có trigger này.
  insert into public.nguoi (id, email, ho_ten, vai_tro)
  select u.id, u.email, split_part(u.email, '@', 1), 'chi_xem'
  from auth.users u
  where u.email is not null
    and not exists (select 1 from public.nguoi n where n.id = u.id)
  on conflict do nothing;
end $$;

-- ----------------------------------------------------------------- thiết bị

-- Mỗi trình duyệt đã đăng nhập là một dòng. Khoá máy nằm ở localStorage của
-- chính trình duyệt đó, nên xoá dữ liệu duyệt web là máy đó thành máy mới —
-- chấp nhận được, vì bảng này để NHÌN và THU HỒI, không phải để định danh.
--
-- CẢNH BÁO: mọi thông tin máy ở đây do trình duyệt tự khai, nên giả được.
-- Dùng nó để nhận ra máy lạ, đừng dùng nó làm hàng rào an ninh.
create table if not exists thiet_bi (
  id          uuid primary key default gen_random_uuid(),
  nguoi_id    uuid not null references nguoi(id) on delete cascade,
  ma_thiet_bi text not null,
  trinh_duyet text,
  he_dieu_hanh text,
  man_hinh    text,
  tac_nhan    text,
  lan_dau     timestamptz not null default now(),
  lan_cuoi    timestamptz not null default now(),
  thu_hoi_luc timestamptz,
  thu_hoi_boi uuid references nguoi(id) on delete set null,
  unique (nguoi_id, ma_thiet_bi)
);

create index if not exists thiet_bi_nguoi_idx on thiet_bi (nguoi_id, lan_cuoi desc);

alter table thiet_bi enable row level security;

-- Xem: của mình, hoặc quản trị xem tất cả.
drop policy if exists tb_doc on thiet_bi;
create policy tb_doc on thiet_bi for select
  using (nguoi_id = auth.uid() or la_quan_tri());

-- Ghi: CHỈ ghi được dòng của chính mình. Không ai khai hộ máy cho người khác,
-- kẻo bảng này đầy máy ma và người ta thu hồi nhầm.
drop policy if exists tb_tu_ghi on thiet_bi;
create policy tb_tu_ghi on thiet_bi for insert
  with check (nguoi_id = auth.uid());

drop policy if exists tb_tu_sua on thiet_bi;
create policy tb_tu_sua on thiet_bi for update
  using (nguoi_id = auth.uid()) with check (nguoi_id = auth.uid());

-- Thu hồi và xoá: chủ máy tự làm được, quản trị làm được với mọi máy.
drop policy if exists tb_quan_tri on thiet_bi;
create policy tb_quan_tri on thiet_bi for all
  using (la_quan_tri()) with check (la_quan_tri());

drop policy if exists tb_tu_xoa on thiet_bi;
create policy tb_tu_xoa on thiet_bi for delete
  using (nguoi_id = auth.uid());

create trigger thiet_bi_nhat_ky
  after insert or update or delete on thiet_bi
  for each row execute function ghi_nhat_ky();

-- Mời người dùng qua email, kèm sẵn vai trò.
--
-- BẪY BẢO MẬT PHẢI TRÁNH, và vì sao bảng này tồn tại:
--
-- Cách làm hiển nhiên là nhét vai trò vào user metadata của Supabase rồi để
-- trigger đọc ra. ĐỪNG. Khi một người tự đăng ký, chính trình duyệt của họ
-- gửi metadata đó lên:
--
--     supabase.auth.signUp({ email, password, options: { data: { vai_tro: 'quan_tri' } } })
--
-- Nghĩa là ai đăng ký được cũng tự phong mình làm quản trị. Trigger 0015 vì
-- thế chỉ đọc 'ho_ten' từ metadata — một cái tên hiển thị, sai thì chỉ xấu
-- màn hình, không mở cửa cho ai.
--
-- Nên vai trò đi đường khác: quản trị ghi vào bảng này TRƯỚC khi gửi lời
-- mời, và chỉ quản trị ghi được. Trigger tra bảng này theo email. Người tự
-- đăng ký mà không có lời mời vẫn rơi về 'chi_xem' như cũ.

create table if not exists loi_moi (
  id           uuid primary key default gen_random_uuid(),
  email        text not null,
  vai_tro      vai_tro not null,
  nguoi_moi_id uuid references nguoi(id) on delete set null,
  tao_luc      timestamptz not null default now(),
  -- Lời mời quá hạn KHÔNG cấp vai trò nữa. Một lời mời quản trị nằm lay lắt
  -- nửa năm trong hộp thư cũ là một cánh cửa mở sẵn.
  het_han      timestamptz not null default now() + interval '7 days',
  dung_luc     timestamptz
);

-- Tra theo email, nên email phải chuẩn hoá. Chặn luôn hai lời mời còn hiệu
-- lực cho cùng một người: mời lại thì thu hồi cái cũ trước.
create unique index if not exists loi_moi_cho_dung_idx
  on loi_moi (lower(trim(email))) where dung_luc is null;

alter table loi_moi enable row level security;

-- Chỉ quản trị. Lời mời ghi sẵn vai trò, nên ai ghi được bảng này là tự
-- phong vai trò được.
drop policy if exists lm_quan_tri on loi_moi;
create policy lm_quan_tri on loi_moi for all
  using (la_quan_tri()) with check (la_quan_tri());

/**
 * Vai trò mà một email ĐÃ ĐƯỢC MỜI nhận, hoặc 'chi_xem' nếu không có lời
 * mời nào còn hiệu lực.
 *
 * Tách riêng khỏi trigger để kiểm được trực tiếp: trigger cần auth.users,
 * mà máy chạy kiểm thử lược đồ không có schema auth.
 */
create or replace function vai_tro_duoc_moi(p_email text) returns vai_tro
  language sql stable security definer set search_path = public as $$
  select coalesce(
    (select lm.vai_tro from loi_moi lm
      where lower(trim(lm.email)) = lower(trim(p_email))
        and lm.dung_luc is null
        and lm.het_han > now()
      order by lm.tao_luc desc
      limit 1),
    'chi_xem'::vai_tro)
$$;

create or replace function danh_dau_loi_moi(p_email text) returns void
  language sql security definer set search_path = public as $$
  update loi_moi set dung_luc = now()
   where lower(trim(email)) = lower(trim(p_email)) and dung_luc is null
$$;

-- --------------------------------------------- trigger đọc được lời mời

do $$
begin
  if to_regclass('auth.users') is null then
    raise notice 'Khong co auth.users — bo qua trigger.';
    return;
  end if;

  create or replace function tao_ho_so_nguoi() returns trigger
    language plpgsql security definer set search_path = public as $f$
  begin
    insert into public.nguoi (id, email, ho_ten, vai_tro)
    values (
      new.id,
      new.email,
      coalesce(nullif(trim(new.raw_user_meta_data ->> 'ho_ten'), ''), split_part(new.email, '@', 1)),
      -- Vai trò lấy từ bảng loi_moi, KHÔNG từ metadata do trình duyệt gửi.
      public.vai_tro_duoc_moi(new.email)
    )
    on conflict (id) do nothing;
    perform public.danh_dau_loi_moi(new.email);
    return new;
  end;
  $f$;

  drop trigger if exists tao_ho_so_khi_dang_ky on auth.users;
  create trigger tao_ho_so_khi_dang_ky
    after insert on auth.users
    for each row execute function tao_ho_so_nguoi();
end $$;

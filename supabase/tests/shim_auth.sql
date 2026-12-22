-- Chỉ dùng khi kiểm thử lược đồ trên Postgres thuần.
-- Trên Supabase, schema auth và auth.uid() đã có sẵn — KHÔNG chạy file này ở đó.
create schema if not exists auth;
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end $$;
-- Trên Supabase thật, role authenticated có quyền vào schema auth.
-- Shim phải cấp lại, nếu không policy nào gọi thẳng auth.uid() sẽ báo
-- "permission denied for schema auth" và kết quả kiểm thử thành vô nghĩa.
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;

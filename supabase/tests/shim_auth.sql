-- Chỉ dùng khi kiểm thử trên Postgres thuần / PostgREST.
-- Trên Supabase, schema auth và auth.uid() đã có sẵn — KHÔNG chạy file này ở đó.
create schema if not exists auth;

-- Khớp định nghĩa thật của Supabase: đọc claim "sub" của JWT.
create or replace function auth.uid() returns uuid
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid;
$$;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'api') then
    create role api login password 'api';
  end if;
end $$;

grant anon, authenticated to api;

-- Trên Supabase thật, authenticated có quyền vào schema auth.
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;

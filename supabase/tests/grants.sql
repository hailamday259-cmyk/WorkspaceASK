-- Cấp quyền bảng cho role của PostgREST. Trên Supabase, phần này do
-- Supabase cấp sẵn; RLS mới là thứ quyết định ai thấy dòng nào.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant select on all tables in schema public to anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

-- =====================================================================
-- Soát xem ba migration và bộ chuẩn nghề đã vào đủ chưa.
-- Dán vào Supabase → SQL Editor → Run. Chỉ ĐỌC, không sửa gì.
-- =====================================================================
select 'bảng mới' as muc,
       count(*) || '/5' as co,
       case when count(*) = 5 then 'đủ' else
         'THIẾU: ' || array_to_string(
           array(select x from unnest(array['khach_hang','muc_ho_so',
                 'ho_so_du_an','agent','agent_du_an']) x
                 where x not in (select table_name from information_schema.tables
                                 where table_schema = 'public')), ', ')
       end as ket_qua
  from information_schema.tables
 where table_schema = 'public'
   and table_name in ('khach_hang','muc_ho_so','ho_so_du_an','agent','agent_du_an')
union all
select 'mục hồ sơ (La bàn)', count(*) || '/11',
       case when count(*) = 11 then 'đủ' else 'chưa đủ' end from muc_ho_so
union all
select 'agent', count(*) || '/20',
       case when count(*) = 20 then 'đủ' else 'chưa đủ' end from agent
union all
select 'chuẩn nghề đã gắn agent', count(agent_ma) || '/' || count(*),
       case when count(*) = 0 then 'CHƯA nạp chuan_skill.sql'
            when count(agent_ma) = count(*) then 'đủ'
            else 'có chuẩn chưa khai agent' end from chuan_skill
union all
select 'cột kho_github của khách', '-',
       case when exists (select 1 from information_schema.columns
                         where table_schema='public' and table_name='khach_hang'
                           and column_name='kho_github') then 'có' else 'THIẾU' end;

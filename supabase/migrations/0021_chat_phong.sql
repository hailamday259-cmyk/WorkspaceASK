-- Hội thoại riêng từng phòng, dùng chung trong phòng.
--
-- Trước đây phien_chat chỉ có nguoi_id, và RLS là "phiên của chính tôi". Nên
-- hai người cùng phòng hỏi AI y hệt nhau hai lần, và không ai thấy đồng
-- nghiệp đã hỏi gì. Với doanh nghiệp một người có vài cộng tác viên thì giá
-- trị nằm đúng ở chỗ nhìn thấy nhau làm gì.

alter table phien_chat add column if not exists phong_ban_ma text
  references phong_ban(ma) on delete set null;

comment on column phien_chat.phong_ban_ma is
  'Phòng mà hội thoại này thuộc về. Null là phiên cá nhân ở màn Chat chung — '
  'vẫn giữ luật cũ: chỉ chủ phiên và quản trị đọc được.';

create index if not exists phien_phong_idx
  on phien_chat (phong_ban_ma, du_an_id, sua_luc desc)
  where phong_ban_ma is not null;

-- ------------------------------------------------------------------- quyền

-- Đọc: phiên của tôi, HOẶC phiên của phòng tôi, hoặc quản trị.
--
-- Cố ý KHÔNG mở phiên cá nhân (phong_ban_ma null) cho cả phòng: người ta vẫn
-- cần chỗ hỏi riêng ở màn Chat chung. Chỉ phiên nào gắn phòng mới là của
-- chung, và giao diện nói rõ điều đó trước khi người dùng gõ chữ đầu tiên.
drop policy if exists chat_doc on phien_chat;
create policy chat_doc on phien_chat for select
  using (
    nguoi_id = auth.uid()
    or la_quan_tri()
    or (phong_ban_ma is not null and phong_ban_ma = phong_cua_toi())
  );

-- Ghi: vẫn chỉ tự mở phiên của mình, và nếu gắn phòng thì phải là phòng mình.
-- Chung để ĐỌC, không chung để mạo danh: mỗi lượt chat vẫn ghi tên người gõ.
drop policy if exists chat_ghi on phien_chat;
create policy chat_ghi on phien_chat for all
  using (nguoi_id = auth.uid() and co_quyen_ghi())
  with check (
    nguoi_id = auth.uid() and co_quyen_ghi()
    and (phong_ban_ma is null or la_quan_tri() or phong_ban_ma = phong_cua_toi())
  );

-- Tin nhắn đi theo quyền của phiên. Viết lại cho khớp chính sách mới, nếu
-- không thì thấy phiên của phòng mà mở ra trống trơn.
drop policy if exists tn_doc on tin_nhan;
create policy tn_doc on tin_nhan for select
  using (exists (
    select 1 from phien_chat p
     where p.id = tin_nhan.phien_id
       and (p.nguoi_id = auth.uid()
            or la_quan_tri()
            or (p.phong_ban_ma is not null and p.phong_ban_ma = phong_cua_toi()))
  ));

-- ------------------------------------------- phòng làm việc bên trong phòng ban
--
-- Màn "Phòng SEO" của dự án xếp chip theo AGENT (Technical SEO, Content, QC…),
-- không theo phòng ban — xem phongCuaDuAn trong src/lib/phongSeo.ts. Mỗi chip
-- là một phòng làm việc, nên mỗi chip có mạch hội thoại riêng; còn phòng ban
-- quyết định AI ĐƯỢC ĐỌC. Gộp hết vào một mạch thì bấm chip nào cũng ra cùng
-- một đoạn chat, và các chip mất hết ý nghĩa.
alter table phien_chat add column if not exists agent_ma text
  references agent(ma) on delete set null;

comment on column phien_chat.agent_ma is
  'Phòng làm việc (agent) mà hội thoại này thuộc về. Null là hội thoại của '
  'cả phòng ban, không gắn phòng làm việc nào.';

drop index if exists phien_phong_idx;
create index if not exists phien_phong_idx
  on phien_chat (phong_ban_ma, du_an_id, agent_ma, sua_luc desc)
  where phong_ban_ma is not null;

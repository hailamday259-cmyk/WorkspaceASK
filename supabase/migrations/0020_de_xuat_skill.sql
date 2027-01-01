-- Khép vòng Kaizen: AI đề xuất sửa văn skill, người duyệt mới áp.
--
-- Trước migration này vòng Kaizen hở một nửa: hàm kaizen soi kết quả, rút ra
-- bài học, ghi vào bảng bai_hoc — rồi dừng. Bài học được nhét vào lời hệ
-- thống mỗi lần chạy, nhưng VĂN SKILL thì không bao giờ tốt lên. Sau một năm,
-- một bước chuẩn có thể vác theo ba chục bài học vá víu mà bản thân nó vẫn sai
-- như ngày đầu.
--
-- LUẬT CỨNG: AI KHÔNG BAO GIỜ GHI THẲNG VÀO chuan_skill. Nó ghi đề xuất vào
-- bảng này, người duyệt mới áp. Cùng một nếp với soan-lich (không ghi thẳng
-- vào viec) và xep-viec (không tự tuyên bố việc đã xong).
--
-- Vì sao cứng đến thế: văn skill là thứ quyết định MỌI lần chạy về sau. AI tự
-- sửa văn skill của chính nó là vòng lặp không có ai đứng ngoài — sai một chữ
-- thì sai hàng loạt, và chính AI là thứ không phát hiện ra.

create table if not exists de_xuat_skill (
  id uuid primary key default gen_random_uuid(),
  chuan_ma text not null references chuan_skill(ma) on delete cascade,

  -- Chụp lại văn CŨ ngay lúc đề xuất. Không tra lại chuan_skill lúc duyệt:
  -- giữa lúc đề xuất và lúc duyệt có thể hàng tuần, và người khác đã sửa tay
  -- rồi. Có bản chụp thì lúc duyệt so được và biết là đã lệch.
  van_cu text not null,
  van_moi text not null,
  ly_do text not null,

  -- Bài học nào dẫn tới đề xuất này. Mảng id, không phải khoá ngoại, vì bài
  -- học có thể bị xoá mà đề xuất vẫn cần giữ để tra lại sau.
  bai_hoc_ids uuid[] not null default '{}',

  trang_thai text not null default 'cho_duyet'
    check (trang_thai in ('cho_duyet', 'da_ap', 'tu_choi')),
  -- Lý do từ chối được giữ lại và nhét vào lời nhắc lượt sau, để AI không đề
  -- xuất lại y hệt thứ người ta vừa bác.
  ly_do_tu_choi text,

  lan_quet_id uuid references lan_quet(id) on delete set null,
  nguoi_duyet_id uuid references nguoi(id),
  duyet_luc timestamptz,
  tao_luc timestamptz not null default now()
);

create index if not exists dxs_cho_duyet_idx
  on de_xuat_skill (trang_thai, tao_luc desc);
create index if not exists dxs_chuan_idx on de_xuat_skill (chuan_ma);

alter table de_xuat_skill enable row level security;

-- Ai đăng nhập cũng đọc được: đây là chỗ minh bạch hoá việc AI muốn đổi gì.
drop policy if exists dxs_doc on de_xuat_skill;
create policy dxs_doc on de_xuat_skill for select
  using (auth.uid() is not null);

-- Chỉ quản trị duyệt. Cố ý KHÔNG dùng co_quyen_ghi(): hàm đó tính cả nhân
-- viên, mà áp một đề xuất là đổi cách làm việc của toàn hệ thống về sau.
drop policy if exists dxs_ghi on de_xuat_skill;
create policy dxs_ghi on de_xuat_skill for all
  using (la_quan_tri()) with check (la_quan_tri());

drop trigger if exists de_xuat_skill_nhat_ky on de_xuat_skill;
create trigger de_xuat_skill_nhat_ky after insert or update or delete
  on de_xuat_skill for each row execute function ghi_nhat_ky();

-- --------------------------------------------------------------- áp đề xuất

/**
 * Áp một đề xuất vào chuan_skill, trong MỘT giao dịch.
 *
 * Làm trong hàm chứ không để ứng dụng gọi hai lượt ghi, vì hai lượt thì có
 * thể lượt đầu xong lượt sau hỏng: văn skill đã đổi mà đề xuất vẫn "chờ
 * duyệt", người ta bấm lần nữa là tăng phiên bản thêm lần nữa.
 *
 * Trả về phiên bản mới của bước chuẩn.
 */
create or replace function ap_de_xuat_skill(p_id uuid) returns int
  language plpgsql security definer set search_path = public as $$
declare
  dx de_xuat_skill%rowtype;
  pb int;
begin
  if not la_quan_tri() then
    raise exception 'Chỉ quản trị mới áp được đề xuất sửa skill.'
      using errcode = '42501';
  end if;

  select * into dx from de_xuat_skill where id = p_id for update;
  if not found then
    raise exception 'Không có đề xuất nào với mã đó.' using errcode = 'P0002';
  end if;
  if dx.trang_thai <> 'cho_duyet' then
    raise exception 'Đề xuất này đã xử lý rồi (%), không áp lại được.', dx.trang_thai
      using errcode = '22023';
  end if;

  update chuan_skill
     set noi_dung = dx.van_moi,
         phien_ban = phien_ban + 1,
         sua_luc = now()
   where ma = dx.chuan_ma
   returning phien_ban into pb;

  if pb is null then
    raise exception 'Bước chuẩn % không còn nữa.', dx.chuan_ma using errcode = 'P0002';
  end if;

  update de_xuat_skill
     set trang_thai = 'da_ap', nguoi_duyet_id = auth.uid(), duyet_luc = now()
   where id = p_id;

  return pb;
end $$;

-- ----------------------------------------------------------------- cài đặt

-- Bật tắt việc ĐỀ XUẤT. Mặc định bật, vì đề xuất không đổi gì cả — nó chỉ
-- nằm chờ người duyệt. Tắt được để khỏi tốn token khi chưa cần.
alter table cai_dat add column if not exists de_xuat_sua_skill boolean not null default true;

comment on column cai_dat.de_xuat_sua_skill is
  'Cho phép Kaizen đề xuất sửa văn skill. KHÔNG có ô "tự duyệt đề xuất" và sẽ '
  'không bao giờ có: văn skill quyết định mọi lần chạy về sau, nên phải có '
  'người đứng ngoài vòng lặp.';

-- Số bài học đang dùng tối thiểu của một bước chuẩn thì mới đề xuất sửa văn.
-- Một bài học lẻ chưa đủ để viết lại cả bước chuẩn.
alter table cai_dat add column if not exists nguong_de_xuat int not null default 3;

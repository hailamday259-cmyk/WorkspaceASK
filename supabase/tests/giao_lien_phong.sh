#!/bin/bash
# Kiểm luật giao việc liên phòng của migration 0022.
#
# ĐỪNG CHẠY VỚI SUPABASE THẬT. Bộ này giả chữ ký JWT bằng set_config, chỉ
# chạy được trên Postgres cục bộ dựng riêng để kiểm.
#
# Phép quan trọng nhất của cả bộ là phép thứ hai: nhân viên giao việc sang
# phòng khác phải BỊ CHẶN Ở POSTGRES. Giao diện có ẩn dropdown hay không
# không liên quan — ai mở DevTools cũng gọi thẳng PostgREST được, nên nếu
# phép đó đậu chỉ vì nút bị ẩn thì coi như không có luật nào cả.
#
# Và nhớ bài học cũ: RLS chặn UPDATE thì KHÔNG báo lỗi, chỉ ảnh hưởng 0 dòng.
# Nên mọi phép sửa ở đây đếm số dòng, không bắt lỗi.
#
P="psql -h /tmp -p 54399 -U postgres -d asktest -tA -v ON_ERROR_STOP=0"
hong=0
la(){ if [ "$2" = "$3" ]; then echo "✓ $1"; else echo "✗ HỎNG $1 — mong $3, ra $2"; hong=$((hong+1)); fi; }

# Dọn rồi dựng lại cảnh: ba người, ba vai, hai phòng khác nhau.
$P >/dev/null <<'SQL'
delete from viec where ten like 'KIEMPHONG%';
insert into phong_ban (ma, ten) values ('kiem_a','Phong Kiem A'), ('kiem_b','Phong Kiem B')
  on conflict (ma) do nothing;
update nguoi set phong_ban_ma='kiem_a' where vai_tro='nhan_vien';
update nguoi set phong_ban_ma='kiem_a' where vai_tro='quan_ly';
SQL

QL=$($P -c "select id from nguoi where vai_tro='quan_ly' and phong_ban_ma='kiem_a' limit 1")
NV=$($P -c "select id from nguoi where vai_tro='nhan_vien' and phong_ban_ma='kiem_a' limit 1")

# Tạo việc KHÔNG gắn dự án, để phép đo chỉ còn phụ thuộc vế phòng ban —
# việc có dự án còn vướng quan_ly_du_an(), đã có bộ kiểm riêng lo.
tao(){ # $1 nguoi_id  $2 phong_ban_ma(hoac NULL)  $3 ten
  local p="$2"; [ "$p" = "NULL" ] && p=null || p="'$p'"
  $P <<SQL 2>&1 | grep -qE "^INSERT 0 1" && echo dau || echo chan
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"$1"}', true);
insert into viec (ten, nguoi_lam_id, nguoi_tao_id, phong_ban_ma, gio_uoc, han, uu_tien)
values ('$3', '$1', '$1', $p, 2, '2027-01-20', 3);
rollback;
SQL
}

echo "--- nhân viên"
la "nhân viên tạo việc trong phòng mình" "$(tao "$NV" kiem_a KIEMPHONG1)" dau
la "nhân viên KHÔNG giao được sang phòng khác" "$(tao "$NV" kiem_b KIEMPHONG2)" chan
la "nhân viên để trống phòng thì vẫn tạo được" "$(tao "$NV" NULL KIEMPHONG3)" dau

echo "--- quản lý"
la "quản lý giao được sang phòng khác" "$(tao "$QL" kiem_b KIEMPHONG4)" dau

echo "--- cửa sau: tạo đúng phòng rồi SỬA sang phòng khác"
# Chặn insert mà quên chặn update là để ngỏ đúng một cửa sau, và cửa đó
# không báo lỗi khi đóng — chỉ ra 0 dòng. Nên đếm dòng.
SUA=$($P <<SQL 2>&1 | grep -oE "^UPDATE [0-9]+" | awk '{print $2}'
begin;
insert into viec (id, ten, nguoi_lam_id, nguoi_tao_id, phong_ban_ma, gio_uoc, han, uu_tien)
values ('11111111-2222-3333-4444-555555555555','KIEMPHONG5','$NV','$NV','kiem_a',2,'2027-01-20',3);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"$NV"}', true);
update viec set phong_ban_ma='kiem_b' where id='11111111-2222-3333-4444-555555555555';
rollback;
SQL
)
la "nhân viên KHÔNG sửa việc sang phòng khác (đếm dòng)" "${SUA:-0}" 0

echo "--- dự phòng theo phòng người tạo"
# Không khai phòng, không có chuan_ma: trigger phải lấy phòng người tạo chứ
# không để rỗng. Việc rỗng phòng là việc không hiện trên dashboard nào.
# tail -2 | head -1: dòng cuối là chữ ROLLBACK, kết quả select nằm ngay trên.
DP=$($P <<SQL 2>&1 | tail -2 | head -1
begin;
insert into viec (ten, nguoi_lam_id, nguoi_tao_id, gio_uoc, han, uu_tien)
values ('KIEMPHONG6','$NV','$NV',2,'2027-01-20',3);
select coalesce(phong_ban_ma,'(rong)') from viec where ten='KIEMPHONG6';
rollback;
SQL
)
la "việc không skill vẫn về phòng của người tạo" "$DP" kiem_a

echo "--- phòng giao được ghi lại"
PG=$($P <<SQL 2>&1 | tail -2 | head -1
begin;
insert into viec (ten, nguoi_lam_id, nguoi_tao_id, phong_ban_ma, gio_uoc, han, uu_tien)
values ('KIEMPHONG7','$NV','$QL','kiem_b',2,'2027-01-20',3);
select coalesce(phong_giao_ma,'(rong)') from viec where ten='KIEMPHONG7';
rollback;
SQL
)
la "việc liên phòng ghi đúng phòng GIAO" "$PG" kiem_a

echo "--- trưởng phòng"
MOT=$($P <<SQL 2>&1 | grep -c "duplicate key"
begin;
update phong_ban set truong_phong_id='$QL' where ma='kiem_a';
update phong_ban set truong_phong_id='$QL' where ma='kiem_b';
rollback;
SQL
)
la "một người không làm trưởng hai phòng" "$MOT" 1

# Dọn sạch. Phải gỡ nguoi.phong_ban_ma TRƯỚC: cảnh dựng ở đầu bộ kiểm không
# nằm trong transaction nào, nên khoá ngoại từ nguoi chặn delete, và delete bị
# chặn thì không kêu — để lại phòng rác cho lần chạy sau.
$P >/dev/null <<'SQL' 2>/dev/null
update nguoi set phong_ban_ma = null where phong_ban_ma in ('kiem_a','kiem_b');
delete from phong_ban where ma in ('kiem_a','kiem_b');
SQL
echo
[ "$hong" = 0 ] && echo "giao liên phòng: tất cả đậu" || echo "giao liên phòng: $hong phép HỎNG"
exit $([ "$hong" = 0 ] && echo 0 || echo 1)

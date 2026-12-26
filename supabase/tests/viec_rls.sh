#!/bin/bash
# Kiểm chính sách ghi của bảng viec — đặc biệt là việc CHƯA GẮN DỰ ÁN.
#
# Có bộ này vì một lỗ quyền đã cắn thật: quản trị bấm "Xác nhận và gửi duyệt"
# thì nhận "new row violates row-level security policy for table viec", trong
# khi nhân viên lại ghi được đúng loại việc đó. Vai trò cao nhất làm được ít
# hơn vai trò thấp nhất.
#
# Hai nửa đều phải giữ: nửa trên chốt lỗ đã vá, nửa dưới chốt rằng bản vá
# KHÔNG nới lỏng chỗ cũ — việc có dự án vẫn phải qua quan_ly_du_an().
#
P="psql -h /tmp -p 54399 -U postgres -d asktest -tA -v ON_ERROR_STOP=0"
hong=0
la(){ if [ "$2" = "$3" ]; then echo "✓ $1"; else echo "✗ HỎNG $1 — mong $3, ra $2"; hong=$((hong+1)); fi; }

thu(){ # $1 nguoi_id  $2 du_an_id(hoac NULL)  $3 nguoi_lam
  local d="$2"; [ "$d" = "NULL" ] && d=null || d="'$d'"
  $P <<SQL 2>&1 | grep -qE "^INSERT 0 1" && echo dau || echo chan
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"$1"}', true);
insert into viec (ten, du_an_id, nguoi_lam_id, nguoi_tao_id, gio_uoc, han, uu_tien)
values ('kiem rls', $d, '$3', '$1', 2, '2027-01-15', 3);
rollback;
SQL
}

QT=$($P -c "select id from nguoi where vai_tro='quan_tri' limit 1")
QL=$($P -c "select id from nguoi where vai_tro='quan_ly' limit 1")
NV=$($P -c "select id from nguoi where vai_tro='nhan_vien' limit 1")
CX=$($P -c "select id from nguoi where vai_tro='chi_xem' limit 1")
DA=$($P -c "select id from du_an limit 1")

echo "--- việc KHÔNG gắn dự án (chỗ vừa vá) ---"
la "quản trị ghi được"            "$(thu "$QT" NULL "$QT")" dau
la "quản lý ghi được"             "$(thu "$QL" NULL "$QL")" dau
la "nhân viên vẫn ghi được"       "$(thu "$NV" NULL "$NV")" dau
la "CHỈ XEM vẫn bị chặn"          "$(thu "$CX" NULL "$CX")" chan
la "nhân viên không giao người khác" "$(thu "$NV" NULL "$QT")" chan

echo "--- việc CÓ gắn dự án (phải y như cũ, không được nới) ---"
la "quản trị ghi được"            "$(thu "$QT" "$DA" "$QT")" dau
la "chỉ xem bị chặn"              "$(thu "$CX" "$DA" "$CX")" chan

echo
[ $hong -eq 0 ] && echo "Tất cả đậu" || echo "$hong HỎNG"
exit $hong

#!/bin/bash
# Kiểm RLS của bảng khach_hang: ai thêm được, ai duyệt được, ai bị chặn.
#
# Chạy trên một CSDL thử, KHÔNG BAO GIỜ chạy vào project Supabase thật.
# Cần: một Postgres trống, có schema auth với auth.uid() đọc từ biến phiên
# `request.jwt.claim.sub` — đúng claim mà auth.uid() đọc (xem supabase/tests/shim_auth.sql), đã chạy hết migrations, và đã
# nạp 5 người thử.
#
# Dùng: PG="-h /tmp -p 54399 -U postgres -d thukh" ./khach_hang_rls.sh
set -u
PG=${PG:-"-h /tmp -p 54399 -U postgres -d thukh"}
dau=0; hong=0
# RLS không báo lỗi khi chặn một lệnh sửa hay xoá: nó làm dòng VÔ HÌNH, nên
# lệnh chạy xong mà đụng 0 dòng. Chỉ vi phạm WITH CHECK mới ném lỗi. Vậy "bị
# chặn" = có lỗi HOẶC đụng 0 dòng. Đo bằng `returning 1` rồi đếm dòng trả về.
thu() { # $1 tên, $2 uid, $3 câu SQL (không dấu ;), $4 'ok' hoặc 'chan'
  local out rc sl
  out=$(PGPASSWORD=x psql $PG -v ON_ERROR_STOP=1 -q -t -A \
        -c "set role authenticated; set local request.jwt.claim.sub = '$2'; $3 returning 1;" 2>&1); rc=$?
  sl=$(echo "$out" | grep -c '^1$')
  if [ "$4" = ok ]; then
    if [ $rc -eq 0 ] && [ "$sl" -ge 1 ]; then dau=$((dau+1)); echo "  ✓ $1"
    else hong=$((hong+1)); echo "  ✗ $1 — mong làm được, rc=$rc, $sl dòng: $(echo "$out"|tail -1)"; fi
  else
    if [ $rc -ne 0 ]; then dau=$((dau+1)); echo "  ✓ $1 (báo lỗi)"
    elif [ "$sl" -eq 0 ]; then dau=$((dau+1)); echo "  ✓ $1 (đụng 0 dòng)"
    else hong=$((hong+1)); echo "  ✗ $1 — LÀM ĐƯỢC $sl dòng, đáng lẽ phải chặn"; fi
  fi
}
QT=aaaa0000-0000-4000-8000-000000000001
QL=aaaa0000-0000-4000-8000-000000000002
NV=aaaa0000-0000-4000-8000-000000000003
NV2=aaaa0000-0000-4000-8000-000000000004
CX=aaaa0000-0000-4000-8000-000000000005

echo "--- thêm khách ---"
thu "quản trị thêm thẳng chính thức" $QT \
 "insert into khach_hang (ten,trang_thai,nguoi_them_id) values ('K-QT','chinh_thuc','$QT')" ok
thu "quản lý thêm thẳng chính thức" $QL \
 "insert into khach_hang (ten,trang_thai,nguoi_them_id) values ('K-QL','chinh_thuc','$QL')" ok
thu "nhân viên thêm dạng chờ duyệt" $NV \
 "insert into khach_hang (ten,trang_thai,nguoi_them_id) values ('K-NV','cho_duyet','$NV')" ok
thu "nhân viên KHÔNG tự cho chính thức" $NV \
 "insert into khach_hang (ten,trang_thai,nguoi_them_id) values ('K-NV-gian','chinh_thuc','$NV')" chan
thu "chỉ xem không thêm được" $CX \
 "insert into khach_hang (ten,trang_thai,nguoi_them_id) values ('K-CX','cho_duyet','$CX')" chan
thu "không mạo danh người khác" $NV \
 "insert into khach_hang (ten,trang_thai,nguoi_them_id) values ('K-mao','cho_duyet','$QL')" chan

echo "--- duyệt ---"
thu "nhân viên KHÔNG tự duyệt khách mình thêm" $NV \
 "update khach_hang set trang_thai='chinh_thuc' where ten='K-NV'" chan
thu "nhân viên sửa được khách mình thêm khi còn chờ" $NV \
 "update khach_hang set nganh='May mặc' where ten='K-NV'" ok
thu "nhân viên KHÁC không sửa được" $NV2 \
 "update khach_hang set nganh='Đổi trộm' where ten='K-NV'" chan
thu "quản lý duyệt được" $QL \
 "update khach_hang set trang_thai='chinh_thuc', nguoi_duyet_id='$QL', duyet_luc=now() where ten='K-NV'" ok
thu "duyệt xong nhân viên hết sửa được" $NV \
 "update khach_hang set nganh='Sửa sau duyệt' where ten='K-NV'" chan
thu "chỉ xem không sửa được" $CX \
 "update khach_hang set nganh='X' where ten='K-QL'" chan

echo "--- xoá ---"
thu "quản lý KHÔNG xoá được" $QL "delete from khach_hang where ten='K-QL'" chan
thu "quản trị xoá được" $QT "delete from khach_hang where ten='K-QT'" ok

echo "--- đọc ---"
# select không có returning, nên đếm thẳng.
sl=$(PGPASSWORD=x psql $PG -q -t -A \
     -c "set role authenticated; set local request.jwt.claim.sub = '$CX'; select count(*) from khach_hang;" 2>&1 | tail -1)
if [ "$sl" -ge 1 ] 2>/dev/null; then dau=$((dau+1)); echo "  ✓ chỉ xem vẫn đọc được danh sách ($sl khách)"
else hong=$((hong+1)); echo "  ✗ chỉ xem đọc được 0 khách — đáng lẽ đọc được"; fi
echo "ĐẬU $dau · HỎNG $hong"
[ $hong -eq 0 ]

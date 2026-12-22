#!/bin/bash
# Kiểm RLS của La bàn dự án: ai điền được, ai duyệt được, ai bị chặn.
# Chạy trên CSDL thử, KHÔNG BAO GIỜ vào project Supabase thật.
# Dùng: PG="-h /tmp -p 54399 -U postgres -d thulb" ./la_ban_rls.sh
set -u
PG=${PG:-"-h /tmp -p 54399 -U postgres -d thulb"}
dau=0; hong=0
# RLS chặn sửa/xoá bằng cách làm dòng VÔ HÌNH, không ném lỗi. Chỉ vi phạm
# WITH CHECK mới báo lỗi. Nên "bị chặn" = có lỗi HOẶC đụng 0 dòng.
thu() { # $1 tên, $2 uid, $3 SQL (không dấu ;), $4 ok|chan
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
NGOAI=aaaa0000-0000-4000-8000-000000000004
CX=aaaa0000-0000-4000-8000-000000000005
DA=dddd0000-0000-4000-8000-000000000001

echo "--- điền hồ sơ ---"
thu "nhân viên trong dự án điền nháp" $NV \
 "insert into ho_so_du_an (du_an_id,muc_ma,noi_dung,trang_thai) values ('$DA','C-DA-05','Mục tiêu...','nhap')" ok
thu "nhân viên KHÔNG tự đánh dấu đã duyệt" $NV \
 "insert into ho_so_du_an (du_an_id,muc_ma,trang_thai) values ('$DA','C-DA-15','da_duyet')" chan
thu "nhân viên gửi duyệt được" $NV \
 "insert into ho_so_du_an (du_an_id,muc_ma,trang_thai) values ('$DA','C-DA-16','cho_duyet')" ok
thu "chỉ xem không điền được" $CX \
 "insert into ho_so_du_an (du_an_id,muc_ma,trang_thai) values ('$DA','C-DA-02','nhap')" chan
thu "người NGOÀI dự án không điền được" $NGOAI \
 "insert into ho_so_du_an (du_an_id,muc_ma,trang_thai) values ('$DA','C-DA-13','nhap')" chan

echo "--- duyệt ---"
thu "nhân viên KHÔNG tự duyệt" $NV \
 "update ho_so_du_an set trang_thai='da_duyet' where muc_ma='C-DA-05'" chan
thu "quản lý dự án duyệt được" $QL \
 "update ho_so_du_an set trang_thai='da_duyet', nguoi_duyet_id='$QL', duyet_luc=now() where muc_ma='C-DA-05'" ok
thu "quản trị duyệt được" $QT \
 "update ho_so_du_an set trang_thai='da_duyet' where muc_ma='C-DA-16'" ok
thu "nhân viên KHÔNG hạ cấp bản đã duyệt" $NV \
 "update ho_so_du_an set trang_thai='nhap' where muc_ma='C-DA-05'" chan

echo "--- danh mục ---"
thu "nhân viên không sửa được danh mục" $NV \
 "update muc_ho_so set ten='Đổi trộm' where ma='C-DA-01'" chan
thu "quản lý cũng không sửa được danh mục" $QL \
 "update muc_ho_so set ten='Đổi trộm' where ma='C-DA-01'" chan
thu "quản trị sửa được danh mục" $QT \
 "update muc_ho_so set ten='Thẻ dự án' where ma='C-DA-01'" ok

echo "--- đọc ---"
for x in "$CX chỉ-xem-trong-dự-án 1" "$NGOAI người-ngoài-dự-án 0"; do
  set -- $x
  sl=$(PGPASSWORD=x psql $PG -q -t -A -c \
    "set role authenticated; set local request.jwt.claim.sub='$1'; select count(*) from ho_so_du_an;" 2>&1 | tail -1)
  if [ "$sl" = "$3" ] || { [ "$3" = 1 ] && [ "${sl:-0}" -ge 1 ] 2>/dev/null; }; then
    dau=$((dau+1)); echo "  ✓ $2 đọc được $sl dòng"
  else hong=$((hong+1)); echo "  ✗ $2 đọc được $sl dòng, mong $3"; fi
done
echo "ĐẬU $dau · HỎNG $hong"
[ $hong -eq 0 ]

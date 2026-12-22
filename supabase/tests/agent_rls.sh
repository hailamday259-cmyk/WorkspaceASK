#!/bin/bash
# Kiểm RLS của bảng agent và agent_du_an: ai chọn agent vào dự án được, ai không.
# Chạy trên CSDL thử, KHÔNG BAO GIỜ vào project Supabase thật.
# Dùng: PG="-h /tmp -p 54399 -U postgres -d asktest" ./agent_rls.sh
set -u
PG=${PG:-"-h /tmp -p 54399 -U postgres -d asktest"}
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
# Đọc thì không có returning, nên đếm riêng.
dem() { # $1 tên, $2 uid, $3 SQL, $4 số dòng mong đợi
  local n
  n=$(PGPASSWORD=x psql $PG -q -t -A \
      -c "set role authenticated; set local request.jwt.claim.sub = '$2'; $3;" 2>&1 | tr -d ' ')
  if [ "$n" = "$4" ]; then dau=$((dau+1)); echo "  ✓ $1 ($n dòng)"
  else hong=$((hong+1)); echo "  ✗ $1 — đọc được $n, mong $4"; fi
}

QT=aaaa0000-0000-4000-8000-000000000001
QL=aaaa0000-0000-4000-8000-000000000002
NV=aaaa0000-0000-4000-8000-000000000003
NGOAI=aaaa0000-0000-4000-8000-000000000004
CX=aaaa0000-0000-4000-8000-000000000005
DA=dddd0000-0000-4000-8000-000000000001

PGPASSWORD=x psql $PG -q -c "delete from agent_du_an where du_an_id='$DA';" >/dev/null

echo "--- chọn agent vào dự án ---"
thu "quản lý dự án chọn được agent" $QL \
 "insert into agent_du_an (du_an_id,agent_ma) values ('$DA','content')" ok
thu "quản trị chọn được agent" $QT \
 "insert into agent_du_an (du_an_id,agent_ma) values ('$DA','qc')" ok
thu "NHÂN VIÊN trong dự án KHÔNG tự chọn agent" $NV \
 "insert into agent_du_an (du_an_id,agent_ma) values ('$DA','offpage')" chan
thu "chỉ xem không chọn được" $CX \
 "insert into agent_du_an (du_an_id,agent_ma) values ('$DA','geo')" chan
thu "người NGOÀI dự án không chọn được" $NGOAI \
 "insert into agent_du_an (du_an_id,agent_ma) values ('$DA','entity')" chan
thu "không chọn được agent không có trong danh mục" $QL \
 "insert into agent_du_an (du_an_id,agent_ma) values ('$DA','agent-bia-ra')" chan

echo "--- giao người phụ trách ---"
thu "quản lý giao người phụ trách được" $QL \
 "update agent_du_an set nguoi_phu_trach_id='$NV' where du_an_id='$DA' and agent_ma='content'" ok
thu "nhân viên KHÔNG tự nhận vai trò" $NV \
 "update agent_du_an set nguoi_phu_trach_id='$NV' where du_an_id='$DA' and agent_ma='qc'" chan
thu "chỉ xem không sửa được" $CX \
 "update agent_du_an set ghi_chu='x' where du_an_id='$DA' and agent_ma='content'" chan

echo "--- bỏ agent khỏi dự án ---"
thu "nhân viên không bỏ được agent" $NV \
 "delete from agent_du_an where du_an_id='$DA' and agent_ma='qc'" chan
thu "quản lý bỏ được agent" $QL \
 "delete from agent_du_an where du_an_id='$DA' and agent_ma='qc'" ok

echo "--- đọc ---"
dem "nhân viên trong dự án đọc được agent của dự án" $NV \
 "select count(*) from agent_du_an where du_an_id='$DA'" 1
dem "chỉ xem trong dự án cũng đọc được" $CX \
 "select count(*) from agent_du_an where du_an_id='$DA'" 1
dem "người NGOÀI dự án đọc ra 0 dòng" $NGOAI \
 "select count(*) from agent_du_an where du_an_id='$DA'" 0
dem "ai đăng nhập cũng đọc được DANH MỤC agent" $NGOAI \
 "select count(*) from agent" 20

echo "--- danh mục agent ---"
thu "nhân viên không sửa được danh mục" $NV \
 "update agent set ten='Đổi bừa' where ma='content'" chan
thu "quản lý cũng KHÔNG sửa được danh mục" $QL \
 "update agent set ten='Đổi bừa' where ma='content'" chan
thu "quản trị sửa được danh mục" $QT \
 "update agent set mo_ta='Viết nội dung theo brief' where ma='content'" ok

echo
echo "ĐẬU $dau · HỎNG $hong"
[ $hong -eq 0 ]

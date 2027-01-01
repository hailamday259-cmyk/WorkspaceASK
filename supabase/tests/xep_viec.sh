#!/usr/bin/env bash
# Kiểm hàng đợi tự giao việc — chạy HÀM EDGE THẬT qua Deno, model thì giả.
#
# ĐỪNG CHẠY VỚI SUPABASE THẬT. Nó sửa hàng đợi, cờ tự chạy và bảng viec.
#
# Phép quan trọng nhất của cả đợt nằm ở đây: BƯỚC CHƯA BẬT CỜ KHÔNG ĐƯỢC TỰ
# CHẠY. Mọi thứ khác hỏng thì tốn công; cái này hỏng thì AI tiêu token vào
# việc chưa ai cho phép.
set -u
S=/tmp/claude-0/s/042265866766/scratchpad
P="psql -h /tmp -p 54399 -U postgres -d asktest -tAc"
# Trigger chot_co_tu_chay() đòi la_quan_tri(), mà psql không có JWT nên
# auth.uid() rỗng và trigger chặn luôn. Đó là hành vi ĐÚNG — không nới trigger
# cho vừa bộ kiểm — nên bộ kiểm giả danh tính quản trị khi bật tắt cờ.
QT=$(psql -h /tmp -p 54399 -U postgres -d asktest -tAc \
  "select id from nguoi where vai_tro='quan_tri' limit 1" | tr -d ' ')
co() {  # co true|false [ma-chuan]
  local loc=""
  [ -n "${2:-}" ] && loc="where ma = '$2'"
  psql -h /tmp -p 54399 -U postgres -d asktest -q <<SQL >/dev/null
select set_config('request.jwt.claims', '{"sub":"$QT"}', false);
update chuan_skill set tu_chay_duoc = $1 $loc;
SQL
}
SVC=$(cat $S/svc.txt)
export SUPABASE_URL=http://localhost:54401 SUPABASE_SERVICE_ROLE_KEY="$SVC" \
       SUPABASE_ANON_KEY="$SVC" XEP_SECRET=bimat-thu \
       BO_CHAY_URL=http://localhost:54401/bochay NHA_CUNG_CAP=bo_chay \
       DEM_CHAY=/tmp/dem-chay.txt DUMP_CHAY=/tmp/dump-chay.txt

dau=0; hong=0
chot() { if [ "$1" = ok ]; then dau=$((dau+1)); echo "✓ $2${3:+ — $3}";
         else hong=$((hong+1)); echo "✗ HỎNG $2${3:+ — $3}"; fi; }
goi() { echo "$1" | $S/deno/bin/deno run -A --quiet $S/chay-xep-viec.ts 2>&1 | tail -1; }

# ---------- dọn ----------
$P "delete from hang_doi_agent" >/dev/null
co false
$P "update viec set trang_thai='chua_lam', tu_agent=false where ten like 'TK %'" >/dev/null
$P "delete from ket_qua_model where viec_id in (select id from viec where ten like 'TK %')" >/dev/null
: > /tmp/dem-chay.txt

# ---------- 1. cửa an toàn: chưa bật cờ nào ----------
R=$(goi '{"headers":{"x-xep-secret":"bimat-thu"},"body":{}}')
XEP=$($P "select count(*) from hang_doi_agent")
CHO=$($P "select count(*) from hang_doi_agent where trang_thai='cho'")
CHAY=$(wc -c < /tmp/dem-chay.txt)
[ "$XEP" -gt 0 ] && chot ok "có xếp việc vào hàng đợi" "$XEP việc" || chot x "có xếp việc vào hàng đợi" "$XEP"
[ "$CHO" = 0 ] && chot ok "KHÔNG việc nào vào trạng thái tự chạy" || chot x "KHÔNG việc nào vào trạng thái tự chạy" "$CHO việc lọt"
[ "$CHAY" = 0 ] && chot ok "KHÔNG GỌI MODEL LẦN NÀO — cửa an toàn giữ được" || chot x "không gọi model" "gọi $CHAY lần"
echo "$R" | grep -q '"da_chay":0' && chot ok "hàm báo đã chạy 0 việc" || chot x "hàm báo đã chạy 0 việc" "$R"

# ---------- 2. bật cờ một bước: phải chạy ----------
# Lấy ĐÚNG chuẩn mà các việc thử đang gắn. Trước đây chỗ này là
# "select ma from chuan_skill where agent_ma='technical-seo' limit 1" — không
# có order by nên mỗi lượt ra một chuẩn khác, và có lượt nó bật cờ cho một
# chuẩn chẳng việc nào dùng, rồi báo là hàng đợi không chạy.
C=$($P "select v.chuan_ma from viec v join chuan_skill c on c.ma=v.chuan_ma
        where v.ten like 'TK %' and c.agent_ma='technical-seo'
        order by v.ten limit 1")
co true "$C"
$P "delete from hang_doi_agent" >/dev/null
R=$(goi '{"headers":{"x-xep-secret":"bimat-thu"},"body":{}}')
CHAY=$(wc -c < /tmp/dem-chay.txt)
DACHAY=$(echo "$R" | grep -oE '"da_chay":[0-9]+' | cut -d: -f2)
[ "${DACHAY:-0}" -gt 0 ] && chot ok "bật cờ thì việc CHẠY THẬT" "$DACHAY việc" || chot x "bật cờ thì việc chạy" "$R"
[ "$CHAY" -gt 0 ] && chot ok "model được gọi thật" "$CHAY lượt" || chot x "model được gọi" "0 lượt"
KQ=$($P "select count(*) from ket_qua_model k join viec v on v.id=k.viec_id where v.ten like 'TK %'")
[ "$KQ" -gt 0 ] && chot ok "kết quả được ghi vào ket_qua_model" "$KQ bản ghi" || chot x "kết quả được ghi" "$KQ"
XONG=$($P "select count(*) from hang_doi_agent where trang_thai='xong'")
[ "$XONG" -gt 0 ] && chot ok "hàng đợi đánh dấu xong" "$XONG" || chot x "hàng đợi đánh dấu xong" "$XONG"

# ---------- 3. trần mỗi lượt ----------
[ "${DACHAY:-0}" -le 3 ] && chot ok "một lượt chạy tối đa 3 việc, không tiêu hết hạn mức" "$DACHAY" \
  || chot x "trần mỗi lượt" "$DACHAY"

# ---------- 4. KHÔNG tự đổi trạng thái việc sang xong ----------
TT=$($P "select count(*) from viec where ten like 'TK %' and trang_thai='xong' and tu_agent")
CO_AGENT=$($P "select count(*) from viec where ten like 'TK %' and tu_agent")
[ "$CO_AGENT" -gt 0 ] && chot ok "việc được đánh dấu có AI nhúng tay" "$CO_AGENT" || chot x "đánh dấu tu_agent" "$CO_AGENT"
[ "$TT" = 0 ] && chot ok "hàm KHÔNG tự tuyên bố việc đã xong — người mới quyết" \
  || chot x "không tự đổi trạng thái" "$TT việc bị đổi"

# ---------- 5. hết hạn mức thì dừng ----------
$P "delete from hang_doi_agent" >/dev/null
$P "update viec set trang_thai='chua_lam' where ten like 'TK %'" >/dev/null
$P "insert into han_muc_ai (nha, mo_hinh, con_luot, tong_luot) values ('openai','gpt-4o-mini',0,500)" >/dev/null
: > /tmp/dem-chay.txt
R=$(goi '{"headers":{"x-xep-secret":"bimat-thu"},"body":{}}')
CHAY=$(wc -c < /tmp/dem-chay.txt)
echo "$R" | grep -q 'het_han_muc' && chot ok "hết hạn mức thì báo rõ lý do dừng" || chot x "báo hết hạn mức" "$R"
[ "$CHAY" = 0 ] && chot ok "HẾT HẠN MỨC THÌ KHÔNG GỌI MODEL LẦN NÀO" || chot x "hết hạn mức vẫn gọi model" "$CHAY lượt"
$P "delete from han_muc_ai where con_luot=0" >/dev/null

# ---------- 6. người gọi tay: phải có quyền ----------
R=$(goi '{"headers":{},"body":{}}')
echo "$R" | grep -q '"status":401' && chot ok "không token thì bị chặn 401" || chot x "chặn khi thiếu token" "$R"
R=$(goi '{"headers":{"x-xep-secret":"sai-bi-mat"},"body":{}}')
echo "$R" | grep -q '"status":401' && chot ok "bí mật sai thì bị chặn, không chạy" || chot x "chặn bí mật sai" "$R"

# ---------- dọn ----------
co false

# ---------- 7. agent đọc tệp gắn vào việc ----------
co false
$P "delete from hang_doi_agent" >/dev/null
$P "delete from tep where duong_dan like 'thu/%'" >/dev/null
$P "update viec set trang_thai='chua_lam' where ten like 'TK %'" >/dev/null
# Xếp hàng đợi TRƯỚC rồi mới gắn tệp, vào đúng việc sắp chạy. Trước đây chỗ
# này chọn việc theo tên, mà hàng đợi rút theo tao_luc và chỉ chạy 3 việc một
# lượt — việc được gắn tệp không nằm trong ba việc đó, nên bộ kiểm báo hỏng
# trong khi mã chạy đúng.
co true "$C"
goi '{"headers":{"x-xep-secret":"bimat-thu"},"body":{"chi_xep":true}}' >/dev/null
VID=$($P "select viec_id from hang_doi_agent where trang_thai='cho'
          order by tao_luc asc limit 1")
$P "insert into tep (ten,duong_dan,phong_ban_ma,viec_id,co_chu,chu,doc_duoc)
    values ('so-lieu.csv','thu/so-lieu.csv','seo','$VID',40,
            'tu_khoa,luot_tim
giay-the-thao,5400','t')" >/dev/null
$P "insert into tep (ten,duong_dan,phong_ban_ma,viec_id,co_chu,chu,doc_duoc)
    values ('hop-dong.pdf','thu/hop-dong.pdf','seo','$VID',900,null,'f')" >/dev/null
co true "$C"
: > /tmp/dump-chay.txt
goi '{"headers":{"x-xep-secret":"bimat-thu"},"body":{}}' >/dev/null
D=$(cat /tmp/dump-chay.txt)
grep -q 'giay-the-thao' <<<"$D" \
  && chot ok "AGENT ĐỌC ĐƯỢC NỘI DUNG TỆP gắn vào việc" \
  || chot x "agent đọc được nội dung tệp" "không thấy dữ liệu tệp trong câu gửi model"
grep -q 'KHÔNG đọc được nội dung' <<<"$D" \
  && chot ok "tệp PDF: nói thẳng là không đọc được, không bịa" \
  || chot x "tệp không đọc được phải được nói rõ" "không thấy lời cảnh báo"
grep -q 'hop-dong.pdf' <<<"$D" \
  && chot ok "vẫn cho model biết có tệp đó tồn tại" \
  || chot x "model phải biết tệp đó tồn tại" "không thấy tên tệp"
co false
$P "delete from tep where duong_dan like 'thu/%'" >/dev/null

echo ""
[ "$hong" = 0 ] && echo "Tất cả đậu ($dau)" || echo "$hong HỎNG / $dau đậu"
exit $([ "$hong" = 0 ] && echo 0 || echo 1)

#!/usr/bin/env bash
# Chèn API key vào Supabase — chỗ DUY NHẤT đúng để đặt khoá.
#
# Vì sao dùng script này thay vì gõ thẳng lệnh: khoá gõ thẳng vào terminal sẽ
# nằm lại trong ~/.bash_history, ai đọc được máy anh là đọc được khoá. Script
# này đọc khoá không hiện lên màn hình và không lưu vào đâu cả.
#
#   ./supabase/dat-khoa.sh
#
set -euo pipefail

echo "Chèn API key cho Edge Function agent."
echo
echo "  1) Claude  (Anthropic) — mặc định của app, hiểu tiếng Việt tốt"
echo "  2) OpenAI"
echo "  3) Bộ chạy riêng (Railway hoặc máy chủ khác của công ty)"
echo
read -rp "Chọn 1, 2 hoặc 3: " chon

if [ "$chon" = "3" ]; then
  # Bộ chạy riêng cần địa chỉ chứ không chỉ khoá, nên đi đường riêng.
  read -rp "Địa chỉ bộ chạy (https://...): " dia_chi
  [ -n "$dia_chi" ] || { echo "Chưa nhập địa chỉ."; exit 1; }
  case "$dia_chi" in
    https://*) ;;
    http://localhost*|http://127.0.0.1*)
      echo "Cảnh báo: địa chỉ localhost chỉ dùng được khi kiểm thử tại máy." ;;
    *) echo "Địa chỉ phải là https. Hàm lam-viec sẽ từ chối địa chỉ này."; exit 1 ;;
  esac

  read -rsp "Khoá bộ chạy đòi (bỏ trống nếu không cần), rồi Enter: " khoa_chay
  echo
  supabase secrets set "BO_CHAY_URL=$dia_chi"
  [ -n "$khoa_chay" ] && supabase secrets set "BO_CHAY_KHOA=$khoa_chay"
  unset khoa_chay

  echo
  echo "Đã đặt BO_CHAY_URL. Thử trước khi triển khai:"
  echo "  BO_CHAY_URL=$dia_chi npm run thu-bo-chay"
  echo "Rồi triển khai lại hàm:"
  echo "  supabase functions deploy lam-viec"
  exit 0
fi

case "$chon" in
  1) ten=ANTHROPIC_API_KEY; dau=sk-ant- ;;
  2) ten=OPENAI_API_KEY;    dau=sk-     ;;
  *) echo "Chỉ nhận 1, 2 hoặc 3."; exit 1 ;;
esac

# -s: không hiện khoá ra màn hình, và không vào lịch sử lệnh.
read -rsp "Dán khoá rồi Enter (màn hình sẽ không hiện gì): " khoa
echo

[ -n "$khoa" ] || { echo "Chưa nhập gì."; exit 1; }
case "$khoa" in
  "$dau"*) ;;
  *) echo "Khoá không bắt đầu bằng '$dau' — có vẻ nhầm nhà cung cấp. Dừng."; exit 1 ;;
esac

supabase secrets set "$ten=$khoa"
unset khoa

echo
echo "Đã đặt $ten. Triển khai lại hàm để nó nhận khoá:"
echo "  supabase functions deploy agent"
echo "  supabase functions deploy lam-viec"
echo
echo "Kiểm: vào màn Chat, gõ một câu, xem dòng nhỏ dưới câu trả lời."
echo "Hiện 'Hiểu bằng Claude' hoặc 'Hiểu bằng OpenAI' là xong."
echo "Vẫn hiện 'Hiểu bằng bộ luật' nghĩa là hàm chưa nhận được khoá."

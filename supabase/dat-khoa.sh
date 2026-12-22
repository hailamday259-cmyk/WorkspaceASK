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
echo
read -rp "Chọn 1 hoặc 2: " chon

case "$chon" in
  1) ten=ANTHROPIC_API_KEY; dau=sk-ant- ;;
  2) ten=OPENAI_API_KEY;    dau=sk-     ;;
  *) echo "Chỉ nhận 1 hoặc 2."; exit 1   ;;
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

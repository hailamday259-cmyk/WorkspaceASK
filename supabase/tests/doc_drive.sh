#!/usr/bin/env bash
# Chạy THẬT hàm doc-drive bằng Deno, với một máy chủ Google giả.
#
# KHÔNG chạy với project Supabase thật. Cần sửa /etc/hosts nên phải có quyền
# root; chạy xong thì trả /etc/hosts về như cũ.
#
# Phép quan trọng nhất là số 2 và số 4:
#   2 — tài liệu chưa mở quyền: Google trả TRANG ĐĂNG NHẬP, vẫn 200. Phải ra
#       chua_mo_quyen, không được trả trang đó về cho AI tóm tắt.
#   4 — trang trong google.com chuyển hướng 302 ra 169.254.169.254. Phải chặn
#       Ở CHẶNG ĐÓ, không chỉ ở địa chỉ đầu.
set -u
cd "$(dirname "$0")/../.."
T=$(mktemp -d); hong=0
la(){ if [ "$2" = "1" ]; then echo "✓ $1"; else echo "✗ HỎNG $1 — $3"; hong=$((hong+1)); fi; }

cat > "$T/gg.cjs" <<'JS'
const http = require('http');
http.createServer((rq, rs) => {
  const u = new URL(rq.url, 'http://x');
  if (u.pathname.includes('/riengtu/')) { rs.writeHead(200,{'content-type':'text/html; charset=utf-8'});
    return rs.end('<!DOCTYPE html><html><head><meta charset=utf-8></head><body>Sign in to continue</body></html>'); }
  if (u.pathname.includes('/khongco/')) { rs.writeHead(404,{'content-type':'text/html'}); return rs.end('<html>404</html>'); }
  if (u.pathname.includes('/vong/')) { rs.writeHead(302,{location:'http://169.254.169.254/latest/meta-data/'}); return rs.end(); }
  rs.writeHead(200,{'content-type':'text/plain; charset=utf-8'});
  rs.end('BÁO CÁO SEO THÁNG 12\n\nTừ khoá chính: sàn gỗ công nghiệp\n');
}).listen(80);
JS
grep -q "docs.google.com" /etc/hosts || echo "127.0.0.1 docs.google.com" >> /etc/hosts
node "$T/gg.cjs" & GG=$!
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy NO_PROXY='*' \
  deno run --allow-net --allow-env --quiet supabase/functions/doc-drive/index.ts & DD=$!
sleep 3
g(){ env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy \
     curl -s -X POST http://localhost:8000 -H 'content-type: application/json' \
     -d "{\"dia_chi\":\"$1\"}"; }

r=$(g 'http://docs.google.com/document/d/ABC/export?format=txt')
case "$r" in *"sàn gỗ công nghiệp"*) la "mở quyền thì đọc được nội dung" 1;; *) la "mở quyền thì đọc được nội dung" 0 "$r";; esac
case "$r" in *'"loi"'*) la "đọc được thì KHÔNG kèm lỗi" 0 "$r";; *) la "đọc được thì KHÔNG kèm lỗi" 1;; esac

r=$(g 'http://docs.google.com/riengtu/d/ABC/export?format=txt')
case "$r" in *chua_mo_quyen*) la "riêng tư: báo chưa mở quyền" 1;; *) la "riêng tư: báo chưa mở quyền" 0 "$r";; esac
case "$r" in *"Sign in"*) la "KHÔNG tuồn trang đăng nhập về cho AI" 0 "$r";; *) la "KHÔNG tuồn trang đăng nhập về cho AI" 1;; esac

r=$(g 'http://docs.google.com/khongco/d/ABC/export?format=txt')
case "$r" in *chua_mo_quyen*) la "404: báo chưa mở quyền" 1;; *) la "404: báo chưa mở quyền" 0 "$r";; esac

r=$(g 'http://docs.google.com/vong/d/ABC/export')
case "$r" in *"địa chỉ nội bộ"*) la "chặn 302 vòng ra IP nội bộ" 1;; *) la "chặn 302 vòng ra IP nội bộ" 0 "$r";; esac
case "$r" in *meta-data*) la "KHÔNG trả nội dung siêu dữ liệu máy chủ" 0 "$r";; *) la "KHÔNG trả nội dung siêu dữ liệu máy chủ" 1;; esac

r=$(g 'http://example.com/a')
case "$r" in *"tên miền google.com"*) la "chặn tên miền ngoài Google" 1;; *) la "chặn tên miền ngoài Google" 0 "$r";; esac
r=$(g 'http://169.254.169.254/latest/meta-data/')
case "$r" in *"địa chỉ nội bộ"*) la "chặn địa chỉ nội bộ ngay từ đầu" 1;; *) la "chặn địa chỉ nội bộ ngay từ đầu" 0 "$r";; esac

kill $GG $DD 2>/dev/null; sed -i '/docs.google.com/d' /etc/hosts; rm -rf "$T"
[ "$hong" = 0 ] && echo "" && echo "ĐẬU hết" || { echo ""; echo "HỎNG $hong"; exit 1; }

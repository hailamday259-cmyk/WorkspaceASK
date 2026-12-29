# Đưa EmberLens V4 sang repo mà Railway đang deploy

Repo Railway deploy: `nptechnology2302023-max/Enshrouded-MAP-realtime`
Phiên làm việc này **không có quyền đọc hay ghi** repo đó (GitHub App của Claude
chưa được cài trên tài khoản `nptechnology2302023-max`), nên toàn bộ V4 đang nằm ở
`hailamday259-cmyk/enshrouded-map`, nhánh `main`, commit `566162b`.

Chọn một trong ba cách dưới đây.

## Cách 1 — Đổi nguồn của Railway (nhanh nhất, không cần copy file)
Railway → service EmberLens → **Settings → Source** → đổi repo sang
`hailamday259-cmyk/enshrouded-map`, nhánh `main` → **Deploy**.
Bản V4 đã sẵn ở đó, build đã chạy thử sạch.

## Cách 2 — Cho Claude quyền vào repo chính, rồi mình push thẳng
1. Cài GitHub App của Claude cho tài khoản `nptechnology2302023-max`:
   https://github.com/apps/claude/installations/select_target
2. Chọn repo `Enshrouded-MAP-realtime`.
3. Nhắn lại trong chat, mình push V4 lên đó và theo dõi deploy.

## Cách 3 — Tự áp vào repo chính bằng tay
Nếu repo chính đang ở đúng bản V3 (commit "Upgrade EmberLens to V3 Terrain Live Map"):

    git clone https://github.com/nptechnology2302023-max/Enshrouded-MAP-realtime
    cd Enshrouded-MAP-realtime
    git am < đường/dẫn/emberlens-v4.patch
    git push

Nếu `git am` báo lỗi vì repo đã khác, dùng `emberlens-v4-files.zip`: giải nén đè lên
thư mục repo (giữ nguyên cấu trúc, có thư mục `tools/v4/`), rồi commit và push.

## Kiểm tra sau khi deploy
- Tiêu đề tab đổi thành **EmberLens V4 · Atlas tài nguyên Enshrouded**
- Thanh công cụ có nút **Atlas tài nguyên**, ô **Địa hình** có thêm **Biome màu**
- Bot Discord có lệnh **/toado**, **/tainguyen**, **/bodo**
- `bridge.json` và biến `EMBERLENS_BRIDGE_KEY` giữ nguyên, V4 không đụng tới.

## File đi kèm
- `emberlens-v4.patch` — 3 commit V4 (áp bằng `git am`)
- `emberlens-v4-files.zip` — 20 file V4 đã đổi/thêm, để copy đè

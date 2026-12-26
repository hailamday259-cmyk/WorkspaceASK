# Cho app đọc tài liệu Drive nội bộ

Mặc định app chỉ đọc được tài liệu đã mở **"Bất kỳ ai có link"**. Tài liệu nội
bộ thì Google trả về trang đăng nhập, và app báo chưa mở quyền.

Cách dưới đây dựng một **tài khoản robot** (service account). Anh chia sẻ thư
mục Drive của công ty cho email của robot, đúng như chia sẻ cho một đồng
nghiệp. Xong — mọi tệp trong thư mục đọc được, **không ai phải bấm đồng ý**,
không có màn hình xin quyền.

Robot chỉ xin quyền **`drive.readonly`**. Nó không sửa, không xoá được gì.

---

## 1. Tạo robot (làm một lần, ~5 phút)

1. Vào <https://console.cloud.google.com/> → tạo project mới, ví dụ `ask-workspace`.
2. **APIs & Services → Library** → bật hai thứ:
   - **Google Drive API**
   - **Google Sheets API**
3. **APIs & Services → Credentials → Create credentials → Service account**.
   - Tên gì cũng được, ví dụ `doc-drive`.
   - Phần "Grant this service account access to project": **bỏ qua**, bấm Done.
     Quyền IAM trong Cloud Console **không** cấp quyền vào Drive hay Sheets —
     chỉ hộp Chia sẻ trên Drive mới cấp. Thêm vai trò ở đây là thừa.
4. Bấm vào robot vừa tạo → tab **Keys** → **Add key → Create new key → JSON**.
   Máy tải về một tệp `.json`. **Đây là khoá bí mật**: ai cầm được nó là đọc
   được mọi tệp đã chia sẻ cho robot.
5. Mở tệp đó, chép **email của robot** (trường `client_email`, dạng
   `ten-robot@project.iam.gserviceaccount.com`).

## 2. Chia sẻ Drive cho robot

Trên Google Drive, mở **thư mục** chứa tài liệu của công ty → **Chia sẻ** →
dán email robot → chọn **Người xem** → Gửi.

Chia sẻ ở cấp **thư mục** là đủ cho mọi tệp bên trong, kể cả tệp thêm sau này.
Không cần chia sẻ từng tệp.

## 3. Nạp khoá vào máy chủ

Khoá chỉ sống trong secret của Supabase. **Không** vào cơ sở dữ liệu, **không**
vào bundle trình duyệt, **không** vào git.

```bash
npx supabase secrets set GOOGLE_SA_JSON="$(cat ~/Downloads/ten-tep-khoa.json)" --remote=hqrglhgilnhfjtytquav
```

```bash
npx supabase functions deploy doc-drive --use-api --remote=hqrglhgilnhfjtytquav
```

Rồi **xoá tệp `.json`** khỏi thư mục Downloads. Cần lại thì tạo khoá mới.

## 4. Thử

Dán link một tài liệu nội bộ vào ô Drive trong chat. Nếu ra nội dung là xong.

Nếu app báo *"Robot chưa được chia sẻ tệp này"* kèm email robot: tệp đó nằm
ngoài thư mục đã chia sẻ. Chia sẻ thêm thư mục chứa nó.

---

## Có gì khác so với trước

| | Chưa có robot | Có robot |
|---|---|---|
| Tài liệu mở link công khai | Đọc được | Đọc được |
| Tài liệu nội bộ | **Không** | Đọc được |
| Sổ Trang tính nhiều tab | Tải cả sổ `.xlsx` về rồi mới biết trong đó có gì | **Hỏi tên tab trước**, rồi chỉ tải phần cần |
| Tệp lớn | Dễ tràn chỗ, app phải đoán tab nào đáng gửi | Ít tràn hơn vì không kéo cả sổ |

Chỗ thứ ba mới là thứ đáng giá nhất. Đường cũ phải đoán; đường robot thì biết
trước có những tab nào.

## Chưa làm được

- **Thư mục**: dán link thư mục vẫn chưa liệt kê tệp bên trong.
- **PDF, Word, ảnh** trên Drive: vẫn chưa đọc được nội dung.
- Robot chỉ thấy thứ đã chia sẻ cho nó. Tệp trong Drive cá nhân của từng
  người thì không, trừ khi họ chia sẻ.

## Vì sao KHÔNG dùng domain-wide delegation

Có một cách khác là cho robot quyền mạo danh mọi người trong tên miền công ty.
Google khuyên tránh, vì nó mạo danh được **bất kỳ ai, kể cả super admin**, và
phải có super admin bật trong Admin console. Chia sẻ thư mục cho robot đạt
đúng việc cần làm mà không mở cánh cửa đó.

## Nếu khoá lộ

Vào Cloud Console → Service account → Keys → xoá khoá cũ → tạo khoá mới → nạp
lại secret. Xoá khoá là cắt quyền ngay, không cần đụng đến Drive.

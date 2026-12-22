# Các bước trong hệ thống — Quét và plan Onsite · Chỉnh sửa onsite


## ⑤ 4.1 Kế hoạch: ticket sửa kỹ thuật
- Quy trình: GĐ2·IV Tối ưu Onsite
- Mã bước: `cn_technical_plan` · AI làm

AI gộp ba báo cáo kiểm tra thành bảng ticket cho Dev: vị trí, kết quả mong muốn có số, cách kiểm lại, ưu tiên và file mẫu.

**Phần bắt buộc trong kết quả:** Kế hoạch tối ưu kỹ thuật · Bảng ticket cho Dev · File mẫu đính kèm

**Đạt khi:** - Mỗi lỗi trong ba báo cáo có một ticket hoặc một dòng «không xử lý, lý do».
- Mỗi ticket có vị trí cụ thể (URL, file, vùng giao diện), kết quả mong muốn có số (vd «301 một bước về https://domain/», «Title 50-60 ký tự», «PageSpeed máy tính tối thiểu 90»), cách kiểm lại và mức ưu tiên đúng cột bảng Tiêu chuẩn.
- File robots.txt mẫu đã đổi yourdomain.com thành tên miền thật, giữ cho phép CSS/JS và dòng Sitemap:.
- Ticket chuyển hướng chỉ dùng 301 một bước.

**Bẫy hay gặp:** - Gộp nhiều URL 404 vào một ticket «sửa 404» thì Dev không làm được: phải liệt kê từng URL và hành động (301 về đâu, sửa link ở đâu, hay khôi phục).
- Ticket «tăng tốc độ» phải chỉ rõ ảnh, mã nguồn hay hosting theo Hướng dẫn mục 21.4.
- Robots mẫu 1 có `Disallow: /*?`: nếu site phân trang bằng ?page= thì phải bỏ dòng này, không chép nguyên.

**Chỉ dẫn chi tiết:**
Đầu vào là ba báo cáo (audit 26 hạng mục, kiểm CMS, soát HTML ngữ nghĩa) lấy từ kết quả các bước trước; chạy riêng thì lấy từ bao_cao_dau_vao. Đầu ra là bảng ticket, mỗi ticket một dòng: Mã | Hạng mục (đúng tên trong bảng Tiêu chuẩn) | Vị trí (URL, file, vùng giao diện) | Hiện trạng (trích từ báo cáo) | Kết quả mong muốn có số (ví dụ "301 một bước về https://domain/", "Title 50-60 ký tự", "Desktop tối thiểu 90") | Cách kiểm lại (công cụ và tiêu chí Pass) | Ưu tiên (Quan trọng trước, Trung bình sau, đúng cột bảng Tiêu chuẩn) | Hướng dẫn theo nền tảng cms (WordPress/Haravan/code, lấy từ mục Quy trình thực thi của hạng mục đó) | Hạn (nếu có han_hoan_thanh). Đính kèm file mẫu khi ticket cần: sitemap.xml (mục 1.5); robots.txt Mẫu 1 dịch vụ hoặc Mẫu 2 e-commerce theo loai_website (mục 2.5, đổi yourdomain.com thành tên miền của website, giữ Allow CSS/JS và dòng Sitemap:, bỏ Disallow: /*? nếu site phân trang bằng ?page=); thẻ OG title/description/image/url/type (5.5); .htaccess 301 www/non-www (10.4) và http về https (mục 12); canonical (14.4); hreflang (7.4); favicon 32x32 và 180x180 (8.4); trang 404 có link trang chủ, danh mục, ô tìm kiếm (16.3). Dùng tra_cam_nang để lấy đúng mục hướng dẫn, không viết lại theo trí nhớ. Mỗi lỗi trong ba báo cáo phải có một ticket hoặc một dòng "không xử lý, lý do". Bẫy: gộp nhiều URL 404 vào một ticket "sửa 404" là không thực thi được, phải liệt kê từng URL và hành động (301 về đâu / sửa link ở đâu / khôi phục); ticket "tăng tốc độ" phải chỉ rõ ảnh, script hay hosting theo mục 21.4; Dev không đọc cẩm nang nên ticket phải tự đủ. Ghi vào fields: so_ticket, so_ticket_quan_trong, so_ticket_trung_binh, so_file_mau.

LUẬT v6.2 (ĐÈ lên mọi chỗ mâu thuẫn phía trên):
- ĐẦU VÀO [2]: đọc TRƯỚC bằng tai_san_du_an: ba báo cáo audit 1.4 (26 hạng mục, CMS, HTML ngữ nghĩa) và biên bản meeting 2.1 — bao_cao_dau_vao chỉ dùng khi chạy riêng.
- TICKET CHỈ CHO LỖI THẬT [14]: mỗi ticket phải ứng với một hạng mục KHÔNG ĐẠT trong audit (ghi STT hạng mục). Hạng mục Đạt không có ticket; «Chưa kiểm được» ghi ở mục riêng «Cần kiểm thêm», không thành ticket. Mức ưu tiên lấy đúng cột ưu tiên của audit. Quyết định đã chốt ở biên bản 2.1 hoặc ở cổng duyệt (vd giữ H1 là slogan) không thành ticket. Không độn ticket cho đủ số.
- URL ĐANG CÓ [13][23]: website đã có URL sạch (ngắn, không dấu, không tham số, đang trả 200) thì GIỮ NGUYÊN — không đề xuất đổi slug hay 301, kể cả khi khác mẫu cấu trúc trong cẩm nang; mẫu cấu trúc chỉ áp cho trang SẮP TẠO. Chỉ đề xuất 301 cho URL hỏng thật (404, chuỗi chuyển hướng, trùng lặp) có bằng chứng công cụ. Mọi URL ghi ra phải chép từ sitemap / bò link thật (robots_sitemap, ban_do_link) hoặc kết quả đã chốt của dự án — không tự gõ slug; trang chưa có thì ghi rõ «(trang mới)».
- ĐẾM TỪ BẢNG [7]: mọi con số tổng (số Đạt / Không đạt / Chưa kiểm được, số ticket, số mục…) phải đếm lại từ CHÍNH bảng vừa lập và cộng bằng công cụ tinh; tổng các trạng thái phải bằng đúng số dòng của bảng. Ghi vào fields đúng số đếm ấy.
## ⑤ 4.1 Kế hoạch: bộ sửa onpage từng URL
- Quy trình: GĐ2·IV Tối ưu Onsite
- Mã bước: `cn_onpage_fix_spec` · AI làm

AI viết title, description, H1, dàn H2, URL, mục lục và internal link đề xuất đúng quy chuẩn cho các URL chưa đạt.

**Phần bắt buộc trong kết quả:** Bảng bộ sửa onpage theo URL

**Đạt khi:** - Title đề xuất 50-60 ký tự, từ khoá chính ở nửa đầu.
- Description đề xuất đúng bộ ngưỡng đã chọn (140-150 hoặc 110-140), có từ khoá chính và phụ.
- H1 chứa từ khoá chính; trang chủ có tên thương hiệu; trang danh mục là tên danh mục ngắn.
- Mọi H2 chứa từ khoá chính, đánh số, đọc tự nhiên.
- URL đề xuất theo cấu trúc Domain/danh-muc/, Domain/danh-muc-cap-1/san-pham/, Domain/blog/, Domain/tag/tu-khoa/; đổi URL thì có dòng «cần 301 từ URL cũ».
- Title, H1, H2 không trùng giữa các URL trong bộ.

**Bẫy hay gặp:** - Nhồi từ khoá vào mọi H2 thành câu vô nghĩa: viết lại cho tự nhiên mà vẫn giữ nguyên cụm.
- URL mới mà không kèm 301 sẽ sinh 404.
- URL đã đạt thì ghi «giữ nguyên», đừng viết lại.

**Chỉ dẫn chi tiết:**
Danh sách mục chưa đạt lấy từ bước chấm checklist; chạy riêng thì lấy muc_onpage_chua_dat. Từ khoá từng URL lấy từ url_tu_khoa. Đầu ra là bảng, mỗi URL một dòng với các cột: Meta Title hiện tại -> đề xuất (kèm số ký tự đếm được, phải trong 50-60, từ khoá chính ở nửa đầu) | Meta Description hiện tại -> đề xuất (số ký tự theo bo_nguong_description: checklist_onpage 140-150, tieu_chuan_technical 110-140, ghi rõ bộ đang dùng, chứa từ khoá chính và phụ) | H1 đề xuất (chứa từ khoá chính; trang chủ thêm ten_thuong_hieu; trang danh mục là tên danh mục ngắn) | Dàn H2 đề xuất (mọi H2 chứa từ khoá chính, đánh số thứ tự, mỗi H2 tóm tắt nội dung bên dưới) | URL đề xuất (chỉ chứa từ khoá chính, ngắn nhất, đúng cấu trúc Domain/danh-muc/, Domain/danh-muc-cap-1/san-pham/, Domain/blog/, Domain/tag/tu-khoa/; nếu đổi URL ghi "cần 301 từ URL cũ") | Mục lục (có/thêm) | Internal link đề xuất (URL đích + anchor text là từ khoá, theo silo; trang chủ dùng H2/H3 trỏ danh mục SEO và danh mục tầng 1) | Ghi chú mở bài/kết bài (câu chứa từ khoá chính cần bôi đậm) | Author và ngày (thiếu thì ghi cần bổ sung). loai_trang giúp chọn quy chuẩn H1 và URL. Title, H1, H2 giữa các URL trong cùng bộ KHÔNG được trùng nhau (mục 9). Dùng tra_cam_nang để tra lại quy chuẩn khi không chắc. Chỉ viết cho URL có trong danh sách mục chưa đạt; URL đã đạt thì ghi "giữ nguyên". Không có từ khoá thì ghi "chưa có dữ liệu từ khoá", không tự bịa. Bẫy: đếm ký tự phải tính cả khoảng trắng và phần " | Brand" plugin tự nối; nhồi từ khoá vào mọi H2 thành câu vô nghĩa thì vẫn phải sửa lại cho tự nhiên mà giữ nguyên cụm; URL mới mà không kèm 301 sẽ sinh 404 ở bước kỹ thuật. Ghi vào fields: so_url_viet, so_title_de_xuat, so_description_de_xuat, so_url_can_301.

LUẬT v6.2 (ĐÈ lên mọi chỗ mâu thuẫn phía trên):
- ĐẦU VÀO [2]: url_tu_khoa để trống thì lấy Keyword Map 2.6 và audit 1.4 bằng tai_san_du_an; chỉ viết cho URL có mục KHÔNG ĐẠT, URL đạt ghi «giữ nguyên».
- URL ĐANG CÓ [13][23]: website đã có URL sạch (ngắn, không dấu, không tham số, đang trả 200) thì GIỮ NGUYÊN — không đề xuất đổi slug hay 301, kể cả khi khác mẫu cấu trúc trong cẩm nang; mẫu cấu trúc chỉ áp cho trang SẮP TẠO. Chỉ đề xuất 301 cho URL hỏng thật (404, chuỗi chuyển hướng, trùng lặp) có bằng chứng công cụ. Mọi URL ghi ra phải chép từ sitemap / bò link thật (robots_sitemap, ban_do_link) hoặc kết quả đã chốt của dự án — không tự gõ slug; trang chưa có thì ghi rõ «(trang mới)».
- GIỌNG VĂN [13][18][30]: đọc hồ sơ dự án (giọng văn, từ cấm, định vị) trước khi viết title / meta / H1 / heading / anchor; không dùng từ bị cấm hay lời tự khen không chứng minh được («hàng đầu», «uy tín», «số 1», «tốt nhất»…); không nêu dự án, khách hàng, giá, con số không có trong hồ sơ hoặc kết quả đã chốt; hồ sơ không cho công khai giá thì không có mục «bảng giá / báo giá».
- KHI SỬA THEO GÓP Ý [31][33]: sửa đúng điều bị góp ý ở MỌI chỗ nó xuất hiện (tóm tắt, bảng, danh sách ảnh, nguồn, «dữ liệu còn thiếu», FAQ…), rồi đọc lại TOÀN BỘ kết quả trước khi nộp. Mục tóm tắt «đã sửa / đã thêm / đã bỏ» chỉ được ghi điều bản mới thật sự có (hoặc thật sự đã gỡ).
## ⑤ 4.1 Duyệt kế hoạch onsite
- Quy trình: GĐ2·IV Tối ưu Onsite
- Mã bước: `cn_technical_gate_plan` · Người duyệt · người duyệt: SEO Manager

Người duyệt chốt bảng ticket trước khi giao Dev; chưa qua bước này thì chưa được sửa website.

**Đạt khi:** - Mọi hạng mục Quan trọng Không đạt (sitemap, robots, breadcrumb, link out, ngôn ngữ, favicon, link 404, SSL, cấu trúc URL, trang 404, phân trang, tốc độ, HTML ngữ nghĩa) đều có ticket.
- Mỗi ticket có vị trí, kết quả mong muốn có số và cách kiểm lại.
- Ticket chuyển hướng chỉ dùng 301 một bước, không dùng 302.
- Không ticket nào đòi đổi CMS ngoài phạm vi hợp đồng.

**Bẫy hay gặp:** - Không duyệt một phần: thiếu một trong các điểm trên thì trả lại cả bảng kèm ghi chú.
- Ticket «sửa hết 404» không có danh sách URL là ticket không làm được.

**Chỉ dẫn chi tiết:**
Trình cho người duyệt: bảng ticket kèm ba con số so_ticket, so_ticket_quan_trong, so_ticket_trung_binh, và danh sách lỗi "không xử lý, lý do". Người duyệt nhìn vào: (1) mọi hạng mục Không đạt ở cột Quan trọng của bảng Tiêu chuẩn (sitemap, robots, breadcrumb, link out, language, favicon, link 404, SSL, cấu trúc URL, trang 404, phân trang, tốc độ, semantic HTML) đều có ticket và xếp trước; (2) mỗi ticket có vị trí cụ thể, kết quả mong muốn có số, cách kiểm lại; (3) file mẫu robots/sitemap đã đổi domain thật, robots không chặn CSS/JS, ecom có chặn giỏ hàng và checkout; (4) ticket redirect chỉ dùng 301 một bước, không 302; (5) không ticket nào đòi thay đổi CMS ngoài phạm vi hợp đồng. Thiếu một trong năm điểm thì trả lại kèm ghi chú, không duyệt một phần. Kế hoạch đã duyệt là căn cứ để QC đối chiếu, nên hạng mục nào bỏ qua ở đây sẽ không được kiểm lại ở bước sau.
## ⑤ 4.3 Thực thi: Dev sửa theo ticket
- Quy trình: GĐ2·IV Tối ưu Onsite
- Mã bước: `cn_technical_dev_execute` · Người làm

Dev/Coder sửa từng ticket đã duyệt trên website thật, ghi nhật ký và nộp bằng chứng.

**Đạt khi:** - Gõ 4 biến thể http://, https://, có www, không www: cả bốn về một địa chỉ bằng một lần 301.
- Gõ một URL không tồn tại: trang báo lỗi hiện ra và mã trạng thái là 404, không phải 200.
- Mở domain/robots.txt: có dòng Sitemap:, không chặn thư mục CSS/JS.
- Mở domain/sitemap.xml: mở được, không lỗi.
- Mọi ticket đều có dòng trong nhật ký.

**Bẫy hay gặp:** - Không sửa nội dung bài viết hay thẻ meta ngoài phạm vi ticket kỹ thuật.
- Đổi cấu trúc URL mà không tạo 301 sẽ làm nổ 404 hàng loạt.
- Sửa chuyển hướng dễ sinh chuỗi mới (http → https → www); bám theo tới URL cuối.

**Chỉ dẫn chi tiết:**
Agent chuẩn bị hộ: gói hồ sơ gồm bảng ticket đã duyệt xếp theo ưu tiên (Quan trọng trước), mỗi ticket kèm đoạn hướng dẫn theo đúng nền tảng (WordPress/Haravan/code) và file mẫu đã đổi domain thật; một checklist "làm xong tự kiểm" cho từng ticket (ví dụ redirect: gõ cả bốn biến thể http/https, www/non-www phải về một URL bằng 301 một bước; trang 404: URL không tồn tại phải trả mã 404, không phải 200; robots: vẫn Allow CSS/JS). Người làm phải: (1) backup trước khi sửa (bảo mật & vận hành, mục 1); (2) làm lần lượt theo thứ tự ưu tiên, không tự thêm plugin ngoài store (mục 5); (3) với mỗi ticket ghi vào nhật ký: đã đổi gì, ở đâu, giờ nào, URL ảnh hưởng; (4) ticket không làm được thì ghi lý do kỹ thuật, không bỏ trống; (5) xong thì tắt chỉnh sửa theme/plugin (mục 6), bấm Hoàn thành và nộp: nhật ký thay đổi, danh sách URL đã sửa, ảnh chụp hoặc file cấu hình (robots.txt, .htaccess) sau khi sửa. Không được sửa nội dung bài viết hay thẻ meta ngoài phạm vi ticket kỹ thuật.

**Ô người làm điền:** Đã backup website trước khi sửa · Nhật ký thay đổi theo ticket · URL đã sửa hoặc đổi · Bằng chứng sau khi sửa
## ⑤ 4.3 Thực thi: cập nhật onpage lên CMS
- Quy trình: GĐ2·IV Tối ưu Onsite
- Mã bước: `cn_onpage_apply` · Người làm

Người làm nhập title, description, H1, H2, URL, internal link đã duyệt vào CMS cho từng URL và nộp danh sách đã cập nhật.

**Đạt khi:** - Mở URL công khai: title trên tab trình duyệt đúng bảng.
- URL cũ (nếu đổi) tự chuyển sang URL mới.
- Mọi URL trong bảng duyệt đều có trong danh sách đã cập nhật hoặc có lý do không làm được.

**Bẫy hay gặp:** - Không cập nhật URL chưa có trong bảng duyệt.
- Plugin SEO có thể tự nối « | Thương hiệu» làm title dài quá 60 ký tự dù ô nhập đúng: báo lại trong ghi chú.
- Xoá cache sau khi lưu, nếu không bước kiểm lại sẽ thấy bản cũ.

**Chỉ dẫn chi tiết:**
Agent chuẩn bị hộ: bảng bộ sửa đã duyệt tách theo URL, mỗi URL một khối có thể chép dán thẳng vào ô của CMS (Meta Title, Meta Description, H1, các H2 theo thứ tự, URL mới, danh sách internal link với anchor, câu mở/kết bài cần bôi đậm), và checklist tự kiểm sau khi lưu. Người làm phải: (1) vào từng bài/trang trong CMS, nhập đúng chữ trong bảng, không tự sửa lại; (2) Meta Title và H1 nhập vào HAI ô khác nhau (tính năng CMS mục 1.3); (3) đổi URL thì tạo 301 từ URL cũ ngay trong CMS (tính năng CMS mục 6) trước khi lưu; (4) internal link đặt đúng anchor, mở tab mới chỉ với link ngoài; (5) bôi đậm từ khoá ở mở bài và kết bài bằng nút in đậm của trình soạn thảo; (6) lưu, mở URL công khai xem lại; (7) bấm Hoàn thành và nộp: danh sách URL đã cập nhật, URL nào không làm được kèm lý do, ảnh chụp ô meta sau khi lưu. Không cập nhật URL chưa có trong bảng duyệt.

**Ô người làm điền:** URL đã cập nhật · Ghi chú cập nhật · Đã tạo 301 cho mọi URL đổi
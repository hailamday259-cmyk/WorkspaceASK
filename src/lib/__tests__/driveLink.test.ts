/**
 * Kiểm phần đọc link Google Drive.
 *
 * Chỗ nguy nhất KHÔNG phải là đọc sai link — đó là đọc đúng link nhưng tài
 * liệu chưa mở quyền: Google trả về TRANG ĐĂNG NHẬP, vẫn 200, vẫn đầy chữ.
 * Nuốt im cái đó là AI tóm tắt trang đăng nhập của Google rồi nói như thể đã
 * đọc tài liệu của khách. nhanLaTrang() phải bắt được mọi dạng đó.
 */
import { cauChuaMo, diaChiXuat, docLink, laNhiPhan, nhanLaTrang, timLinkTrongCau } from '../driveLink'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const ok = (s: string) => { const k = docLink(s); if ('loi' in k) throw new Error(k.loi); return k }

// --------------------------------------------------------- đọc đúng loại
const ID = '1AbCdEfGh_IjKlMnOpQrStUvWxYz0123456789'
la('Google Tài liệu', ok(`https://docs.google.com/document/d/${ID}/edit?usp=sharing`).loai === 'tai_lieu')
la('Google Trang tính', ok(`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0`).loai === 'trang_tinh')
la('Google Trình chiếu', ok(`https://docs.google.com/presentation/d/${ID}/edit`).loai === 'trinh_chieu')
la('tệp trên Drive', ok(`https://drive.google.com/file/d/${ID}/view?usp=drive_link`).loai === 'tep')
la('link dạng open?id=', ok(`https://drive.google.com/open?id=${ID}`).loai === 'tep')
la('thư mục nhận ra được', ok(`https://drive.google.com/drive/folders/${ID}`).loai === 'thu_muc')
la('đường /u/0/ của tài khoản thứ hai vẫn đọc được',
   ok(`https://docs.google.com/document/u/0/d/${ID}/edit`).loai === 'tai_lieu')
la('lấy đúng mã tài liệu', ok(`https://docs.google.com/document/d/${ID}/edit`).id === ID)

// --------------------------------------------------- đổi sang địa chỉ tải
la('Tài liệu → xuất txt',
   ok(`https://docs.google.com/document/d/${ID}/edit`).diaChiTai
   === `https://docs.google.com/document/d/${ID}/export?format=txt`)
la('Trang tính → xuất xlsx, KHÔNG phải csv',
   ok(`https://docs.google.com/spreadsheets/d/${ID}/edit`).diaChiTai
   === `https://docs.google.com/spreadsheets/d/${ID}/export?format=xlsx`)
la('Trình chiếu → xuất txt',
   ok(`https://docs.google.com/presentation/d/${ID}/edit`).diaChiTai
   === `https://docs.google.com/presentation/d/${ID}/export/txt`)
la('Trang tính lấy đuôi xlsx', ok(`https://docs.google.com/spreadsheets/d/${ID}/edit`).duoi === 'xlsx')
la('thư mục KHÔNG có địa chỉ tải', ok(`https://drive.google.com/drive/folders/${ID}`).diaChiTai === null)
la('mọi địa chỉ tải đều là https của Google',
   [diaChiXuat('tai_lieu', ID), diaChiXuat('trang_tinh', ID), diaChiXuat('trinh_chieu', ID),
    diaChiXuat('tep', ID)].every((u) => !!u && /^https:\/\/(docs|drive)\.google\.com\//.test(u)))

// ------------------------------------------------------------ chặn bậy bạ
// Người dùng dán link, tức là họ chọn được địa chỉ máy chủ đi tải. Rào ở đây
// là lớp đầu; hàm trên Supabase còn rào lại ở từng chặng chuyển hướng.
const chan = (s: string) => 'loi' in docLink(s)
la('chặn http://', chan(`http://docs.google.com/document/d/${ID}/edit`))
la('chặn tên miền giả mạo', chan(`https://docs.google.com.ke-gian.vn/document/d/${ID}/edit`))
la('chặn tên miền khác hẳn', chan('https://example.com/document/d/abcdefghij/edit'))
la('chặn địa chỉ nội bộ', chan('https://169.254.169.254/latest/meta-data/'))
la('chặn localhost', chan('http://localhost:8080/'))
la('chặn file://', chan('file:///etc/passwd'))
la('chặn chuỗi rỗng', chan('   '))
la('chặn link Google nhưng không có mã', chan('https://drive.google.com/drive/my-drive'))
la('mã quá ngắn cũng chặn', chan('https://docs.google.com/document/d/abc/edit'))

// --------------------------------------- BẪY CHÍNH: trang HTML, không phải tài liệu
la('loại nội dung text/html là trang, không phải tài liệu',
   nhanLaTrang('text/html; charset=utf-8', 'Nội dung gì đó'))
la('bắt được <!DOCTYPE html', nhanLaTrang(null, '<!DOCTYPE html><html><body>Đăng nhập'))
la('bắt được <html lang=', nhanLaTrang(null, '<html lang="en"><head>'))
la('bắt được <meta charset', nhanLaTrang(null, '\n  <meta charset=utf-8><title>Lỗi 404'))
la('bắt được dù viết HOA', nhanLaTrang(null, '<!DOCTYPE HTML PUBLIC'))
la('bắt được dù có khoảng trắng đầu', nhanLaTrang(null, '\n\n   <!doctype html>'))
la('chữ thuần thì KHÔNG nhận nhầm là trang',
   !nhanLaTrang('text/plain', 'Báo cáo SEO tháng 12\n\nTừ khoá chính: sàn gỗ'))
la('csv thuần KHÔNG nhận nhầm', !nhanLaTrang('text/csv', 'tu_khoa,luong\nsàn gỗ,14800'))
la('bài viết có NHẮC tới chữ html mà không phải HTML thì vẫn qua',
   !nhanLaTrang('text/plain', 'Bài này hướng dẫn dùng thẻ heading trong html ngữ nghĩa.'))

// --------------------------------------------------------------- câu mách
const c = cauChuaMo('tai_lieu')
la('câu mách nói rõ là CHƯA ĐỌC ĐƯỢC GÌ', /KHÔNG đọc được gì/.test(c))
la('câu mách chỉ đúng nút cần bấm', c.includes('Chia sẻ') && c.includes('Bất kỳ ai có đường liên kết'))
la('câu mách gọi đúng tên loại', c.includes('Google Tài liệu'))
la('câu mách của trang tính gọi đúng tên', cauChuaMo('trang_tinh').includes('Google Trang tính'))


// ------------------------------------- link dán LẪN trong câu người dùng gõ
{
  // Mã tài liệu dưới đây là mã GIẢ. Đừng dán mã tài liệu thật của ai vào bộ
  // kiểm: tệp kiểm nằm trong repo, mà mã tài liệu Google là thứ chỉ cần có là
  // mở được nếu tài liệu để chế độ "ai có link".
  const mot = timLinkTrongCau(
    'Soan cong viec theo timeline trong link sau https://docs.google.com/spreadsheets/d/1ThuNghiemGiaKhongPhaiTaiLieuThat01/edit?gid=2075042186#gid=2075042186 giup t')
  la('nhặt được link Sheets lẫn trong câu', mot.length === 1, String(mot.length))
  la('lấy đúng id', mot[0]?.id === '1ThuNghiemGiaKhongPhaiTaiLieuThat01', mot[0]?.id)
  la('biết là trang tính', mot[0]?.loai === 'trang_tinh', mot[0]?.loai)

  la('câu không có link thì ra rỗng',
     timLinkTrongCau('viet 3 bai cho du an A truoc thu 6').length === 0)
  la('link KHÔNG phải Google thì bỏ qua',
     timLinkTrongCau('xem https://vi-du.vn/tai-lieu nhe').length === 0)
  la('link thư mục Drive bỏ qua, vì không đọc được',
     timLinkTrongCau('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp').length === 0)

  la('hai link khác nhau thì lấy cả hai', timLinkTrongCau(
     'https://docs.google.com/document/d/1AAAAAAAAAAAAAAAAAAAA/edit va '
     + 'https://docs.google.com/spreadsheets/d/1BBBBBBBBBBBBBBBBBBBB/edit').length === 2)
  la('cùng một tài liệu dán hai lần thì chỉ lấy một', timLinkTrongCau(
     'https://docs.google.com/document/d/1AAAAAAAAAAAAAAAAAAAA/edit '
     + 'https://docs.google.com/document/d/1AAAAAAAAAAAAAAAAAAAA/edit?usp=sharing').length === 1)

  // Người ta hay dán link rồi gõ dấu câu ngay sau.
  la('dấu chấm dính cuối link vẫn đọc được', timLinkTrongCau(
     'Doc file nay https://docs.google.com/document/d/1AAAAAAAAAAAAAAAAAAAA/edit.').length === 1)
  la('link trong ngoặc vẫn đọc được', timLinkTrongCau(
     '(https://docs.google.com/document/d/1AAAAAAAAAAAAAAAAAAAA/edit)').length === 1)
  la('http thường cũng nhặt, để docLink tự từ chối sau',
     timLinkTrongCau('http://docs.google.com/document/d/1AAAAAAAAAAAAAAAAAAAA/edit').length === 0)
}

/* ---------------------------------------------------------------------
 * Vì sao xlsx chứ không csv, và vì sao hai ca trên từng chốt ngược lại.
 *
 * CSV chỉ chở được MỘT bảng. Gọi export?format=csv lên một sổ nhiều tab thì
 * Google trả về đúng tab đầu tiên, mã 200, không một lời cảnh báo. Sổ báo
 * cáo thật có mấy chục tab, nên người dùng hỏi tab nào cũng nhận được câu
 * "sổ không có sheet đó" — nghe như lỗi quyền, thật ra là mất 35/36 tab
 * ngay từ lúc tải.
 *
 * Bộ kiểm cũ chốt đúng hành vi sai ấy, nên nó không hề kêu. Đây là lời nhắc
 * rằng một ca kiểm xanh chỉ chứng minh mã khớp với điều người viết TƯỞNG là
 * đúng.
 * ------------------------------------------------------------------- */

la('link Trang tính đi đường nhị phân', laNhiPhan('trang_tinh'))
la('Tài liệu thì không', !laNhiPhan('tai_lieu'))
la('Trình chiếu thì không', !laNhiPhan('trinh_chieu'))
la('địa chỉ xuất không còn chữ format=csv',
   !(diaChiXuat('trang_tinh', ID) ?? '').includes('format=csv'))

console.log(`\nlink Drive: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

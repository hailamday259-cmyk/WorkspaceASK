/**
 * Đọc link Google Drive, đổi thành địa chỉ tải được chữ.
 *
 * Vì sao phải có chỗ này: link người ta chép từ Drive là link để MỞ BẰNG MẮT
 * (…/edit, …/view). Tải thẳng link đó về chỉ được một trang HTML đầy mã
 * JavaScript, không có nội dung tài liệu. Muốn lấy chữ thì phải đổi sang địa
 * chỉ "export" riêng của Google.
 *
 * MỘT ĐIỀU PHẢI NÓI THẲNG: cách này chỉ đọc được tài liệu đã mở quyền "bất kỳ
 * ai có đường liên kết". Tài liệu riêng tư thì Google trả về trang đăng nhập —
 * vẫn là HTTP 200, vẫn có nội dung, nhưng là trang đăng nhập chứ không phải
 * tài liệu. Nuốt im cái đó rồi đưa cho AI là tệ nhất: AI sẽ tóm tắt trang đăng
 * nhập của Google và nói như thể đã đọc tài liệu của khách. Nên nhanLaTrang()
 * bên dưới bắt đúng ca đó.
 */

export type LoaiDrive = 'tai_lieu' | 'trang_tinh' | 'trinh_chieu' | 'tep' | 'thu_muc'

export interface LinkDrive {
  loai: LoaiDrive
  id: string
  /** Địa chỉ tải được chữ. Thư mục thì không có. */
  diaChiTai: string | null
  /** Đuôi tệp của thứ tải về, để đặt tên cho mẩu đính kèm. */
  duoi: string
}

export interface LoiLink { loi: string }

const MAU: { re: RegExp; loai: LoaiDrive }[] = [
  { re: /docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([\w-]{10,})/i, loai: 'tai_lieu' },
  { re: /docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{10,})/i, loai: 'trang_tinh' },
  { re: /docs\.google\.com\/presentation\/(?:u\/\d+\/)?d\/([\w-]{10,})/i, loai: 'trinh_chieu' },
  { re: /drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([\w-]{10,})/i, loai: 'thu_muc' },
  { re: /drive\.google\.com\/file\/(?:u\/\d+\/)?d\/([\w-]{10,})/i, loai: 'tep' },
  { re: /drive\.google\.com\/open\?[^#]*\bid=([\w-]{10,})/i, loai: 'tep' },
  { re: /drive\.google\.com\/uc\?[^#]*\bid=([\w-]{10,})/i, loai: 'tep' },
]

export const NHAN_LOAI: Record<LoaiDrive, string> = {
  tai_lieu: 'Google Tài liệu', trang_tinh: 'Google Trang tính',
  trinh_chieu: 'Google Trình chiếu', tep: 'Tệp trên Drive', thu_muc: 'Thư mục Drive',
}

export function docLink(tho: string): LinkDrive | LoiLink {
  const s = tho.trim()
  if (!s) return { loi: 'Chưa dán link nào.' }
  if (!/^https:\/\//i.test(s)) return { loi: 'Link phải bắt đầu bằng https://' }
  let u: URL
  try { u = new URL(s) } catch { return { loi: 'Link không đọc được.' } }
  const host = u.hostname.toLowerCase()
  if (host !== 'docs.google.com' && host !== 'drive.google.com') {
    return { loi: `Chỉ nhận link docs.google.com hoặc drive.google.com, không nhận ${host}.` }
  }
  for (const m of MAU) {
    const k = m.re.exec(s)
    if (!k) continue
    const id = k[1]
    if (m.loai === 'thu_muc') {
      return { loai: 'thu_muc', id, diaChiTai: null, duoi: '' }
    }
    return { loai: m.loai, id, diaChiTai: diaChiXuat(m.loai, id), duoi: duoiCua(m.loai) }
  }
  return { loi: 'Link Google nhưng không thấy mã tài liệu trong đó. Chép lại link từ nút Chia sẻ.' }
}

function duoiCua(l: LoaiDrive): string {
  return l === 'trang_tinh' ? 'xlsx' : 'txt'
}

/**
 * Link này phải tải dạng nhị phân không?
 *
 * Chỉ Trang tính: sổ lấy về dạng .xlsx để có đủ mọi tab. Tài liệu và Trình
 * chiếu xuất ra chữ thuần là đủ.
 */
export function laNhiPhan(l: LoaiDrive): boolean {
  return l === 'trang_tinh'
}

/** Địa chỉ "export" của Google — chỗ duy nhất trả về chữ thuần. */
export function diaChiXuat(loai: LoaiDrive, id: string): string | null {
  if (loai === 'tai_lieu') return `https://docs.google.com/document/d/${id}/export?format=txt`
  // xlsx chứ KHÔNG phải csv. CSV chỉ chở được MỘT bảng, nên Google lặng lẽ
  // trả về đúng tab đầu tiên và bỏ hết phần còn lại — sổ 36 tab về còn 1.
  // Người dùng hỏi tab nào cũng nhận được câu "không có sheet đó".
  if (loai === 'trang_tinh') return `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`
  if (loai === 'trinh_chieu') return `https://docs.google.com/presentation/d/${id}/export/txt`
  if (loai === 'tep') return `https://drive.google.com/uc?export=download&id=${id}`
  return null
}

/**
 * Thứ tải về có phải trang HTML của Google thay vì tài liệu không?
 *
 * Đây là cái bẫy chính. Tài liệu chưa mở quyền thì Google KHÔNG báo lỗi rõ
 * ràng: nó trả về một trang đăng nhập hoặc trang "không tìm thấy", dạng HTML.
 * Nếu cứ thế đưa vào prompt thì AI đọc trang đăng nhập của Google và tóm tắt
 * nó, nghe y như đã đọc tài liệu thật.
 */
export function nhanLaTrang(loaiNoiDung: string | null, noiDung: string): boolean {
  if (loaiNoiDung && /text\/html/i.test(loaiNoiDung)) return true
  const d = noiDung.slice(0, 400).toLowerCase()
  return /<!doctype html|<html[\s>]|<meta charset/.test(d)
}

export function cauChuaMo(loai: LoaiDrive): string {
  return `Google không cho tải ${NHAN_LOAI[loai]} này — nhiều khả năng chưa mở quyền xem. `
    + 'Vào Drive, bấm Chia sẻ, đổi "Quyền truy cập chung" thành "Bất kỳ ai có đường liên kết" '
    + '(vai trò Người xem), rồi dán lại link. KHÔNG đọc được gì từ tài liệu này.'
}

/**
 * Nhặt link Google Drive/Docs/Sheets nằm LẪN trong câu người dùng gõ.
 *
 * Người dùng dán thẳng link vào ô chat rồi bảo "đọc timeline trong link này".
 * Trước đây app chỉ đọc link khi bấm nút "+ Google Drive", nên câu có link đi
 * thẳng lên model, và model trả lời "tôi không đọc được link" — đúng, nhưng
 * người dùng đọc câu đó thì tưởng app hỏng.
 *
 * Chỉ nhặt link Google. Link khác bỏ qua, để nguyên trong câu.
 */
export function timLinkTrongCau(cau: string): LinkDrive[] {
  const ra: LinkDrive[] = []
  const thay = new Set<string>()
  // Cắt ở khoảng trắng và ở các dấu hay dính vào cuối link khi người ta dán.
  for (const mau of cau.split(/[\s<>"']+/)) {
    // Bỏ dấu dính hai đầu: người ta hay viết "(link)" hoặc "link." Không bỏ
    // thì cái dấu đó làm link không khớp, và app lặng lẽ bỏ qua tài liệu.
    const sach = mau.replace(/^[([{]+/, '').replace(/[.,;:)\]}]+$/, '')
    if (!/^https?:\/\/(docs|drive)\.google\.com\//i.test(sach)) continue
    const kq = docLink(sach)
    if ('loi' in kq || kq.loai === 'thu_muc') continue
    if (thay.has(kq.id)) continue
    thay.add(kq.id)
    ra.push(kq)
  }
  return ra
}

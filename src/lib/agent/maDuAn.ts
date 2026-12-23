/**
 * Đặt mã dự án từ tên, khi AI đề xuất tạo dự án mới.
 *
 * Mã dự án là cột `ma` trong bảng du_an: viết hoa, không dấu, dùng để gọi
 * tắt trong câu chat và trong báo cáo. Trùng mã là hỏng dữ liệu, nên hàm
 * này nhận vào danh sách mã ĐANG CÓ và tự tránh.
 *
 * KHÔNG tự bịa mã khi tên không ra được chữ nào (tên toàn ký tự lạ): trả về
 * null để phía gọi hỏi lại người dùng, chứ không lưu một dự án mã vô nghĩa.
 *
 * Hàm thuần, không chạm mạng, nên kiểm được bằng bộ kiểm thường.
 */

import { boDau } from '../docSkillMd'

/** Độ dài mã tối đa, để mã còn gọn khi hiện trong bảng. */
export const DAI_NHAT = 12

export function maTuTenDuAn(ten: string, daCo: readonly string[] = []): string | null {
  const sach = boDau(ten).toUpperCase().replace(/[^A-Z0-9]+/g, '')
  if (!sach) return null

  const goc = sach.slice(0, DAI_NHAT)
  const co = new Set(daCo.map((m) => m.toUpperCase()))
  if (!co.has(goc)) return goc

  // Trùng thì thêm số. Cắt bớt gốc để tổng vẫn trong giới hạn, chứ không
  // để mã dài ra mãi.
  for (let i = 2; i < 100; i++) {
    const duoi = String(i)
    const ung = goc.slice(0, DAI_NHAT - duoi.length) + duoi
    if (!co.has(ung)) return ung
  }
  return null
}

/**
 * Gộp các tên dự án mà AI nhắc tới nhưng chưa có trong CSDL.
 *
 * Gộp theo tên đã bỏ dấu và viết thường, nên "Dự án A" nhắc ba lần trong
 * một câu chỉ ra MỘT dự án đề xuất. Trước đây mỗi việc không khớp lại đẩy
 * ra một dòng "Không tìm thấy dự án" riêng, nên hỏi một câu bốn dự án thì
 * màn hình hiện mười mấy dòng y hệt nhau.
 *
 * Giữ NGUYÊN VĂN cái tên người dùng viết lần đầu, không viết hoa viết
 * thường lại: đó là tên khách, không phải chuỗi để mình trang trí.
 */
/**
 * Khoá dùng để coi hai cách viết là CÙNG một dự án: bỏ dấu, viết thường,
 * gộp khoảng trắng. Dùng chung cho cả lúc gộp và lúc tra ngược, kẻo gộp
 * một kiểu mà tra một kiểu thì việc lạc mất dự án.
 */
export function khoaTen(ten: string): string {
  return boDau(ten.trim()).toLowerCase().replace(/\s+/g, ' ')
}

export function gomTenDuAnMoi(tens: readonly string[]): string[] {
  const thay = new Map<string, string>()
  for (const t of tens) {
    const g = t.trim()
    if (!g) continue
    const khoa = khoaTen(g)
    if (!thay.has(khoa)) thay.set(khoa, g)
  }
  return [...thay.values()]
}

/** Bỏ dòng hỏi lại trùng nhau, giữ nguyên thứ tự lần đầu xuất hiện. */
export function gomHoiLai(ds: readonly string[]): string[] {
  const thay = new Map<string, string>()
  for (const d of ds) {
    const g = d.trim()
    if (g && !thay.has(g)) thay.set(g, g)
  }
  return [...thay.values()]
}

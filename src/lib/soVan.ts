/**
 * So hai bản văn theo DÒNG, để người duyệt thấy ngay chỗ nào đổi.
 *
 * Tự viết thay vì thêm thư viện diff: repo này có đúng 4 dependency, và một
 * bộ so theo dòng đủ dùng thì gói gọn trong chừng này. Thêm một thư viện cho
 * việc này là đổi 30KB bundle lấy thứ tự làm được.
 *
 * So theo DÒNG chứ không theo từ, vì văn skill là văn bản có cấu trúc —
 * người duyệt đọc theo mục và gạch đầu dòng, không đọc theo từ.
 *
 * Thuật toán là chuỗi con chung dài nhất (LCS) quy hoạch động. Với văn skill
 * vài trăm dòng thì bảng vài chục nghìn ô, chạy tức thì.
 */

export type LoaiDong = 'giu' | 'them' | 'bo'
export interface DongSo { loai: LoaiDong; chu: string }

/** Trần để một bản văn bất thường không làm treo trình duyệt. */
export const TRAN_DONG = 2000

export function soVan(cu: string, moi: string): DongSo[] {
  const a = cu.split('\n')
  const b = moi.split('\n')

  if (a.length > TRAN_DONG || b.length > TRAN_DONG) {
    // Quá dài thì không so nữa — nói thẳng chứ đừng hiện một bảng sai.
    return [
      { loai: 'bo', chu: `[Bản cũ ${a.length} dòng]` },
      { loai: 'them', chu: `[Bản mới ${b.length} dòng]` },
      { loai: 'giu', chu: `[Quá dài để so từng dòng, xem toàn văn bên dưới]` },
    ]
  }

  // d[i][j] = số dòng chung dài nhất của a[i..] và b[j..]
  const d: number[][] = Array.from(
    { length: a.length + 1 }, () => new Array(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      d[i][j] = a[i] === b[j]
        ? d[i + 1][j + 1] + 1
        : Math.max(d[i + 1][j], d[i][j + 1])
    }
  }

  const ra: DongSo[] = []
  let i = 0, j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { ra.push({ loai: 'giu', chu: a[i] }); i++; j++ }
    else if (d[i + 1][j] >= d[i][j + 1]) { ra.push({ loai: 'bo', chu: a[i] }); i++ }
    else { ra.push({ loai: 'them', chu: b[j] }); j++ }
  }
  while (i < a.length) { ra.push({ loai: 'bo', chu: a[i] }); i++ }
  while (j < b.length) { ra.push({ loai: 'them', chu: b[j] }); j++ }
  return ra
}

export interface DemSo { them: number; bo: number; giu: number }

export function demSo(ds: DongSo[]): DemSo {
  const d: DemSo = { them: 0, bo: 0, giu: 0 }
  for (const x of ds) d[x.loai === 'giu' ? 'giu' : x.loai]++
  return d
}

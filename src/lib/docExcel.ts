/**
 * Đọc .xlsx / .xls thành chữ, ngay trên trình duyệt.
 *
 * Trước đây app từ chối Excel và bảo người dùng "lưu lại dạng .csv rồi đính
 * kèm". Nhưng báo cáo SEO của công ty toàn là .xlsx, và .csv chỉ chứa ĐƯỢC
 * MỘT sheet — bắt người ta xuất tay từng sheet là đẩy việc sang cho họ.
 *
 * Đổi từng sheet thành một khối CSV, có ghi tên sheet. Model đọc CSV tốt hơn
 * đọc bảng dàn cột bằng khoảng trắng, và CSV cũng gọn token hơn.
 *
 * Sheet rỗng thì bỏ qua, nhưng VẪN ghi tên nó vào danh sách đã bỏ — người đọc
 * kết quả cần biết là sổ có sheet đó mà không có gì bên trong, chứ không phải
 * app quên đọc.
 */

import * as XLSX from 'xlsx'

export interface KetQuaExcel {
  chu: string
  tenSheet: string[]
  sheetRong: string[]
}

/** Quá số này thì ngừng, kẻo một sổ khổng lồ làm treo trình duyệt. */
export const TOI_DA_O = 200_000

export function docExcel(buf: ArrayBuffer): KetQuaExcel {
  const so = XLSX.read(buf, { type: 'array' })
  const khoi: string[] = []
  const tenSheet: string[] = []
  const sheetRong: string[] = []
  let soO = 0

  for (const ten of so.SheetNames) {
    const sheet = so.Sheets[ten]
    if (!sheet) { sheetRong.push(ten); continue }
    const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false, strip: true })
    if (!csv.trim()) { sheetRong.push(ten); continue }
    tenSheet.push(ten)
    soO += csv.length
    khoi.push(`### SHEET: ${ten}\n${csv.trimEnd()}`)
    if (soO > TOI_DA_O) {
      khoi.push(`### (DỪNG: sổ quá lớn, chỉ đọc tới sheet "${ten}")`)
      break
    }
  }

  const dau: string[] = []
  if (tenSheet.length) dau.push(`Sổ Excel có ${tenSheet.length} sheet có dữ liệu: ${tenSheet.join(', ')}.`)
  // Nói ra sheet rỗng, đừng lặng lẽ bỏ. Người đọc cần phân biệt "sheet rỗng"
  // với "app quên đọc sheet đó".
  if (sheetRong.length) dau.push(`Sheet rỗng, không có gì để đọc: ${sheetRong.join(', ')}.`)

  return { chu: `${dau.join(' ')}\n\n${khoi.join('\n\n')}`.trim(), tenSheet, sheetRong }
}

export function laExcel(duoi: string): boolean {
  return duoi === 'xlsx' || duoi === 'xls' || duoi === 'xlsm'
}

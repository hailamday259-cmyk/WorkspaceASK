/**
 * Đọc tài liệu Google bằng vé của robot.
 *
 * Khác đường công khai ở hai chỗ, và cả hai đều đáng giá:
 *
 * 1. ĐỌC ĐƯỢC TÀI LIỆU NỘI BỘ. Chỉ cần thư mục đã chia sẻ cho email robot.
 *
 * 2. VỚI SỔ TRANG TÍNH, BIẾT TÊN TAB TRƯỚC KHI TẢI. Đường công khai phải
 *    kéo nguyên sổ .xlsx về rồi mới biết trong đó có gì; sổ mấy chục tab
 *    thì tràn chỗ, và app phải ĐOÁN tab nào đáng gửi. Sheets API cho hỏi
 *    danh sách tab bằng một lời gọi nhẹ, nên chọn xong mới tải đúng phần
 *    cần — hết đoán.
 *
 * Mọi địa chỉ ở đây do máy chủ dựng từ mẫu cố định; người dùng chỉ góp mã
 * tệp, và mã ấy bị soi bằng maTepHopLe trước khi ghép. Đường này mang vé,
 * nên để người dùng đặt địa chỉ là giao vé cho họ.
 */

import { gocDrive, gocSheets, layVe, maTepHopLe } from './googleSA.ts'

/** Trần chữ lấy về từ một tệp. Bằng trần của khối tệp bên client. */
export const TOI_DA_CHU = 120_000

export interface KetQuaDoc {
  chu: string
  tenSheet?: string[]
  loi?: string
}

async function goiGoogle(diaChi: string): Promise<Response> {
  return await fetch(diaChi, { headers: { authorization: `Bearer ${await layVe()}` } })
}

/**
 * Biến mã lỗi của Google thành câu người đọc làm được gì với nó.
 *
 * 404 ở đây gần như luôn có đúng một nguyên nhân: tệp CÓ thật nhưng chưa
 * chia sẻ cho robot. Google cố tình trả 404 thay vì 403 để người lạ không
 * dò được là tệp có tồn tại hay không. Nói "không tìm thấy" là đẩy người
 * dùng đi kiểm tra sai chỗ.
 */
export function cauLoi(ma: number, emailRobot: string): string {
  if (ma === 404 || ma === 403) {
    return 'Robot chưa được chia sẻ tệp này. Mở tệp (hoặc thư mục chứa nó) '
      + `trên Drive, bấm Chia sẻ, thêm ${emailRobot} với quyền Người xem.`
  }
  if (ma === 401) {
    return 'Vé của robot bị Google từ chối. Khoá trong GOOGLE_SA_JSON có thể '
      + 'đã bị thu hồi, hoặc Drive API chưa được bật cho project.'
  }
  if (ma === 429) return 'Google đang chặn vì gọi quá nhiều. Thử lại sau vài phút.'
  return `Google trả lỗi ${ma} khi đọc tệp này.`
}

/** Danh sách tên tab của một sổ, bằng một lời gọi nhẹ (không kéo dữ liệu). */
export async function tenCacTab(id: string): Promise<{ ten: string[] } | { ma: number }> {
  if (!maTepHopLe(id)) return { ma: 400 }
  const r = await goiGoogle(
    `${gocSheets()}/v4/spreadsheets/${encodeURIComponent(id)}`
    + '?fields=sheets.properties.title',
  )
  if (!r.ok) return { ma: r.status }
  const d = await r.json() as { sheets?: { properties?: { title?: string } }[] }
  return { ten: (d.sheets ?? []).map((s) => s.properties?.title ?? '').filter(Boolean) }
}

/**
 * Lấy nội dung các tab đã chọn, dựng đúng khuôn "### SHEET:" mà bộ đọc tệp
 * đính kèm vẫn dùng — nên mọi thứ phía sau không phải biết dữ liệu từ đâu tới.
 */
export async function docCacTab(
  id: string, ten: string[],
): Promise<{ chu: string } | { ma: number }> {
  if (!maTepHopLe(id)) return { ma: 400 }
  if (!ten.length) return { chu: '' }
  const q = ten.map((t) => `ranges=${encodeURIComponent(t)}`).join('&')
  const r = await goiGoogle(
    `${gocSheets()}/v4/spreadsheets/${encodeURIComponent(id)}/values:batchGet`
    + `?${q}&majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`,
  )
  if (!r.ok) return { ma: r.status }
  const d = await r.json() as { valueRanges?: { values?: unknown[][] }[] }
  const khoi: string[] = []
  let dem = 0
  for (let i = 0; i < ten.length; i++) {
    const hang = d.valueRanges?.[i]?.values ?? []
    const than = hang.map((h) => h.map((o) => String(o ?? '')).join(',')).join('\n')
    if (!than.trim()) continue
    const them = `### SHEET: ${ten[i]}\n${than}`
    if (dem + them.length > TOI_DA_CHU) {
      khoi.push(`### (DỪNG Ở ĐÂY: còn tab chưa gửi vì hết chỗ.)`)
      break
    }
    khoi.push(them)
    dem += them.length
  }
  return { chu: khoi.join('\n\n') }
}

/** Tài liệu và Trình chiếu: Drive xuất thẳng ra chữ thuần. */
export async function xuatChu(id: string): Promise<{ chu: string } | { ma: number }> {
  if (!maTepHopLe(id)) return { ma: 400 }
  const r = await goiGoogle(
    `${gocDrive()}/drive/v3/files/${encodeURIComponent(id)}/export?mimeType=text%2Fplain`,
  )
  if (!r.ok) return { ma: r.status }
  const chu = await r.text()
  return { chu: chu.length > TOI_DA_CHU ? chu.slice(0, TOI_DA_CHU) : chu }
}

/**
 * Cắt một sổ Excel đã đổi sang chữ, theo SHEET chứ không theo ký tự.
 *
 * Vì sao cần: báo cáo SEO thật có cả chục sheet. Bản cũ cắt thẳng ở ký tự
 * thứ 60.000, nên sheet nằm sau bị chặt giữa chừng hoặc mất hẳn. Người dùng
 * hỏi "soạn lịch theo sheet Công việc tuần T1/2027", sheet ấy nằm cuối sổ,
 * model không thấy nó trong phần được gửi và trả lời thẳng là không có —
 * model nói đúng, lỗi nằm ở chỗ cắt.
 *
 * Hai điều bộ này làm khác:
 *
 * 1. SHEET ĐƯỢC NHẮC TRONG CÂU HỎI ĐƯỢC ƯU TIÊN. Người ta chỉ đích danh
 *    sheet nào thì gửi sheet ấy trước, phần còn lại xếp sau.
 * 2. CẮT TRỌN SHEET, không chặt giữa bảng. Nửa cái bảng còn tệ hơn không có:
 *    model tưởng đã đọc hết rồi kết luận trên nửa dữ liệu.
 *
 * Sheet bị bỏ VẪN được nêu tên trong phần gửi đi, để model biết sổ còn sheet
 * khác mà nó chưa được đọc, thay vì tưởng sổ chỉ có bấy nhiêu.
 */

import { boDau } from './docSkillMd'

export interface Sheet { ten: string; chu: string }
export interface KetQuaCat { chu: string; boSheet: string[] }

const DAU_SHEET = '### SHEET: '

/** Sổ đã đổi sang chữ có dấu sheet không? Không thì để bộ cắt thường lo. */
export function coSheet(chu: string): boolean {
  return chu.includes(DAU_SHEET)
}

/** Tách phần mở đầu và từng sheet ra khỏi chữ mà docExcel dựng. */
export function tachSheet(chu: string): { dau: string; sheet: Sheet[] } {
  const i = chu.indexOf(DAU_SHEET)
  if (i < 0) return { dau: chu, sheet: [] }
  const dau = chu.slice(0, i).trim()
  const sheet: Sheet[] = []
  for (const phan of chu.slice(i).split(DAU_SHEET)) {
    if (!phan.trim()) continue
    const xuong = phan.indexOf('\n')
    const ten = (xuong < 0 ? phan : phan.slice(0, xuong)).trim()
    const than = xuong < 0 ? '' : phan.slice(xuong + 1).trimEnd()
    sheet.push({ ten, chu: than })
  }
  return { dau, sheet }
}

/**
 * Rút tên sheet về khoá so sánh: bỏ dấu, hạ chữ thường, BỎ HẾT DẤU CÂU VÀ
 * KHOẢNG TRẮNG.
 *
 * Vì sao bỏ cả dấu câu: Excel KHÔNG CHO dấu / trong tên sheet. Người dùng
 * nhớ sheet là "Công việc tuần T1/2027" và gõ đúng như vậy, nhưng trong sổ
 * nó phải mang tên khác — "T1.2027", "T1-2027" hay "T1 2027". So nguyên văn
 * thì trượt, sheet bị xếp xuống cuối rồi bỏ, và model báo là chưa được gửi.
 * Đó chính là lỗi người dùng gặp.
 */
export function khoaSheet(s: string): string {
  return boDau(s).replace(/[^a-z0-9]+/g, '')
}

/**
 * Câu hỏi có nhắc tên sheet này không?
 *
 * So bằng khoá ở trên, nên "T1/2027", "T1.2027" và "T1 2027" là một. Khoá
 * ngắn dưới 3 ký tự thì bỏ qua, kẻo một sheet tên "T1" khớp với mọi câu có
 * chữ "t1".
 */
export function duocNhac(tenSheet: string, cau: string): boolean {
  const t = khoaSheet(tenSheet)
  if (t.length < 3) return false
  return khoaSheet(cau).includes(t)
}

/**
 * Chấm độ GIỐNG giữa tên sheet và câu hỏi, từ 0 đến 1.
 *
 * Vì sao cần, và đây là lỗi đã cắn thật: duocNhac ở trên đòi tên sheet nằm
 * NGUYÊN VĂN trong câu. Người dùng không nhớ nguyên văn. Họ gõ "sheet Công
 * việc tháng 1/2027" trong khi sổ ghi "Công việc tuần T12027" — lệch đúng
 * một chữ (tháng/tuần) và một chữ T. Khoá so sánh thành "congviectuant12027"
 * so với "…congviecthang12027…": KHÔNG khớp. Sheet tụt xuống cuối hàng đợi,
 * rơi vào nhóm 17 sheet bị bỏ, và model trả lời thật thà là chưa được đọc.
 *
 * Nên chấm theo TỪNG TỪ thay vì đòi khớp cả cụm:
 *   · từ có chữ số (t12027, 2027) nặng 3 — nó mới là thứ phân biệt được
 *     "tuần T12027" với "tuần T9", chứ "công việc" thì sheet nào cũng có;
 *   · từ dài từ 4 ký tự nặng 2;
 *   · từ ngắn nặng 1, và bỏ hẳn từ 1 ký tự cho đỡ nhiễu.
 *
 * Số còn được so cả phần rời: "t12027" không nằm trong "thang12027", nhưng
 * "12027" thì có. Thiếu chỗ này là hụt đúng ca người dùng gặp.
 *
 * Từ CHỮ phải khớp TRỌN TỪ, không phải khớp chuỗi con. Bản đầu của hàm này
 * so chuỗi con và lập tức sai: sheet "Tổng quan" đậu ngưỡng cho câu hỏi về
 * "Ngân sách quảng cáo", vì "quan" nằm trong "quảng". Khớp lỏng kiểu đó thì
 * sheet sai được ưu tiên, đúng thứ bộ này sinh ra để chặn.
 */
export function diemKhop(tenSheet: string, cau: string): number {
  const kCau = khoaSheet(cau)
  if (!kCau) return 0
  if (duocNhac(tenSheet, cau)) return 1

  const tu = boDau(tenSheet).split(/[^a-z0-9]+/).filter((x) => x.length > 1)
  if (!tu.length) return 0
  const tuCau = new Set(boDau(cau).split(/[^a-z0-9]+/).filter(Boolean))

  let duoc = 0
  let tong = 0
  for (const t of tu) {
    const coSo = /[0-9]/.test(t)
    const nang = coSo ? 3 : t.length >= 4 ? 2 : 1
    tong += nang
    if (tuCau.has(t)) { duoc += nang; continue }
    // "t12027" trượt vì câu ghi "tháng 1/2027" → "thang12027". Phần số của
    // nó thì vẫn nằm trong đó, và phần số mới là thứ nhận dạng được sheet.
    if (coSo) {
      const so = t.replace(/[^0-9]/g, '')
      if (so.length >= 3 && kCau.includes(so)) duoc += nang * 0.8
    }
  }
  return tong === 0 ? 0 : duoc / tong
}

/**
 * Dưới mức này thì coi như câu hỏi không nhắc tới sheet.
 *
 * 0,5 nghĩa là phải khớp quá nửa trọng số. Hạ thấp hơn thì "Tổng quan" cũng
 * đòi được ưu tiên chỉ vì câu có chữ "tổng".
 */
export const NGUONG_KHOP = 0.5

/**
 * Cắt theo sheet, trong hạn mức ký tự.
 *
 * Thứ tự: sheet được nhắc trong câu hỏi trước, rồi các sheet còn lại theo
 * thứ tự trong sổ. Sheet nào không còn chỗ thì bỏ trọn và ghi tên vào cuối.
 *
 * Nếu RIÊNG sheet đầu tiên đã vượt hạn mức thì đành cắt giữa nó — thà có
 * nửa sheet người ta cần còn hơn không có gì — nhưng phải ghi rõ là đã cắt.
 */
/** Câu hỏi có vẻ đang chỉ đích danh một sheet không? */
export function coNhacSheet(cau: string): boolean {
  return /\bsheet\b|\btrang t[íi]nh\b|\btab\b/i.test(boDau(cau))
}

export function catTheoSheet(chu: string, cau: string, hanMuc: number): KetQuaCat {
  const { dau, sheet } = tachSheet(chu)
  if (!sheet.length) {
    return chu.length <= hanMuc
      ? { chu, boSheet: [] }
      : { chu: chu.slice(0, hanMuc), boSheet: [] }
  }

  // Xếp theo điểm giống, cao trước. Sheet khớp nguyên văn được 1 điểm nên
  // vẫn đứng đầu như cũ; thay đổi là sheet GẦN GIỐNG giờ cũng được ưu tiên
  // thay vì rơi xuống cuối rồi bị bỏ.
  const cham = sheet.map((s, i) => ({ s, d: diemKhop(s.ten, cau), i }))
  const gan = cham.filter((x) => x.d >= NGUONG_KHOP).sort((a, b) => b.d - a.d || a.i - b.i)
  const uuTien = [
    ...gan.map((x) => x.s),
    ...cham.filter((x) => x.d < NGUONG_KHOP).map((x) => x.s),
  ]

  const lay: Sheet[] = []
  const bo: string[] = []
  let con = hanMuc - dau.length
  for (const s of uuTien) {
    const can = s.chu.length + s.ten.length + 16
    if (can <= con) { lay.push(s); con -= can; continue }
    // Sheet đầu tiên mà đã không vừa: cắt nó, chứ đừng trả về sổ rỗng.
    if (!lay.length && con > 200) {
      lay.push({
        ten: s.ten,
        chu: s.chu.slice(0, con - 200)
          + `\n…[CẮT BỚT: sheet này dài ${s.chu.length} ký tự, không gửi hết được]`,
      })
      con = 0
      continue
    }
    bo.push(s.ten)
  }

  // Giữ nguyên thứ tự trong sổ cho những sheet được gửi, để model đọc theo
  // mạch của sổ; chỉ việc CHỌN mới ưu tiên theo câu hỏi.
  const theoSo = sheet.filter((g) => lay.some((l) => l.ten === g.ten))
    .map((g) => lay.find((l) => l.ten === g.ten)!)

  const phan = theoSo.map((s) => `${DAU_SHEET}${s.ten}\n${s.chu}`)
  if (bo.length) {
    phan.push(`### (CHƯA GỬI ${bo.length} SHEET vì quá dài: ${bo.join(', ')}. `
      + 'Nếu cần một trong số này, bảo người dùng nói rõ tên sheet rồi gửi lại.)')
  }
  // Người dùng chỉ đích danh một sheet mà sổ không có tên nào khớp: nói
  // thẳng, và liệt kê tên THẬT của mọi sheet. Để model tự suy ra là sổ
  // không có sheet đó thì nó hay nói "chưa được gửi" — nghe như lỗi gửi,
  // trong khi sự thật là tên sheet khác với tên người dùng nhớ.
  if (coNhacSheet(cau) && !sheet.some((s) => duocNhac(s.ten, cau))) {
    // Tên không khớp nguyên văn, nhưng có sheet gần giống và nó ĐÃ ĐƯỢC GỬI
    // ở trên. Phải nói rõ là đã gửi — nếu không, model nhìn thấy lời nhắc
    // "không sheet nào mang tên đó" rồi báo là chưa đọc được, trong khi nội
    // dung đang nằm ngay trước mắt nó. Đó đúng là chuyện đã xảy ra.
    const dung = gan.filter((x) => theoSo.some((t) => t.ten === x.s.ten))
    if (dung.length) {
      phan.push('### (LƯU Ý: câu hỏi nhắc một tên sheet không có thật trong sổ. '
        + `Sheet gần tên nhất là "${dung[0].s.ten}", và NỘI DUNG CỦA NÓ ĐÃ ĐƯỢC `
        + 'GỬI ở trên — hãy dùng nó để trả lời, đồng thời nói cho người dùng biết '
        + 'bạn đang dùng sheet tên đó. TUYỆT ĐỐI không nói là tệp hay sheet chưa '
        + 'được gửi.)')
    } else {
      phan.push('### (LƯU Ý: câu hỏi có nhắc một sheet, nhưng KHÔNG sheet nào '
        + `trong sổ mang tên đó. Sổ có đúng ${sheet.length} sheet: `
        + `${sheet.map((s) => s.ten).join(', ')}. Hãy nói rõ cho người dùng `
        + 'biết điều này và hỏi họ muốn dùng sheet nào, đừng nói là tệp chưa '
        + 'được gửi.)')
    }
  }
  return { chu: [dau, ...phan].filter(Boolean).join('\n\n'), boSheet: bo }
}

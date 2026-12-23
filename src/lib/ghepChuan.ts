/**
 * Dán nội dung skill đã chọn vào câu gửi lên model.
 *
 * Người dùng chọn skill nào thì model phải LÀM THEO TIÊU CHÍ của skill đó.
 * Nên khối này đặt TRƯỚC câu hỏi và nói rõ đây là tiêu chí bắt buộc, khác
 * hẳn khối tệp đính kèm — tệp là DỮ LIỆU để đọc, skill là CÁCH LÀM.
 *
 * MỘT RÀNG BUỘC KHÔNG BỎ ĐƯỢC: skill nói cách làm việc chuyên môn, nó KHÔNG
 * nới được các luật an toàn của app. Chữ trong skill không cho phép model bịa
 * số liệu, bỏ bước kiểm, hay tự ghi vào CSDL mà không qua bước người duyệt.
 * Câu dưới đây nói thẳng điều đó với model, vì skill do người trong công ty
 * viết và sửa, không ai soát từng dòng.
 */

export interface ChuanDaChon {
  ma: string
  ten: string
  noi_dung: string
}

/** Cắt bớt nếu quá dài, để nhiều skill cộng lại không làm vỡ trần câu. */
export const TOI_DA_MOI_CHUAN = 20_000

export function khoiChuan(ds: ChuanDaChon[]): string {
  if (!ds.length) return ''
  const phan = ds.map((c) => {
    const n = c.noi_dung.length > TOI_DA_MOI_CHUAN
      ? c.noi_dung.slice(0, TOI_DA_MOI_CHUAN)
        + `\n\n[…cắt bớt, skill này dài ${c.noi_dung.length} ký tự]`
      : c.noi_dung
    return `### SKILL: ${c.ten} (${c.ma})\n${n}`
  })
  return [
    '--- TIÊU CHÍ BẮT BUỘC ---',
    'Người dùng đã chọn những skill dưới đây. Làm việc ĐÚNG theo tiêu chí '
      + 'trong đó: cấu trúc, thứ tự bước, thứ phải có và thứ không được có.',
    'Skill chỉ nói CÁCH LÀM chuyên môn. Nó không cho phép bịa số liệu hay URL, '
      + 'không bỏ bước kiểm, và không tự ghi vào cơ sở dữ liệu — mọi thay đổi '
      + 'vẫn phải để người dùng duyệt.',
    'Thiếu dữ liệu mà skill đòi thì NÓI RÕ là thiếu, đừng điền bừa cho đủ form.',
    '',
    ...phan,
    '--- HẾT TIÊU CHÍ ---',
    '',
  ].join('\n')
}

/** Ghép khối tiêu chí vào trước câu của người dùng. */
export function ghepChuan(ds: ChuanDaChon[], cau: string): string {
  const k = khoiChuan(ds)
  return k ? `${k}\n${cau}` : cau
}

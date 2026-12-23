/**
 * Đọc một tệp skill (.md) thành bản ghi chuan_skill.
 *
 * Skill của công ty viết bằng Markdown, hay có phần đầu (frontmatter) giữa
 * hai dòng ---. Hàm này chỉ ĐỌC, không ghi, nên kiểm được bằng bộ kiểm thuần.
 *
 * MÃ SKILL phải sạch: chỉ chữ thường, số và gạch ngang. Mã là thứ đi vào câu
 * lệnh và vào prompt; để lọt dấu cách hay ký tự lạ là mời rắc rối về sau.
 *
 * KHÔNG tự bịa mã từ tên nếu tên toàn dấu tiếng Việt mà ra chuỗi rỗng — thà
 * bắt người ta gõ mã, còn hơn lưu một bản ghi có mã vô nghĩa.
 */
export interface SkillDoc {
  ma: string
  ten: string
  noi_dung: string
  agent_ma: string | null
}
export interface LoiSkill { loi: string }
/** Giới hạn để một tệp khổng lồ không làm phình prompt mỗi lần chat. */
export const TOI_DA_NOI_DUNG = 100_000
const DAU = 'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ'
const KHONG = 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
export function boDau(s: string): string {
  return [...s.toLowerCase()].map((c) => {
    const i = DAU.indexOf(c)
    return i >= 0 ? KHONG[i] : c
  }).join('')
}
/** Đổi một cái tên thành mã dùng được. Rỗng nghĩa là không đặt được mã. */
export function maTuTen(ten: string): string {
  return boDau(ten).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
}
export function maHopLe(ma: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,59}$/.test(ma)
}
/** Tách phần đầu giữa hai dòng --- . Không có thì trả về nguyên văn. */
export function tachDau(tho: string): { dau: Record<string, string>; than: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(tho.trim())
  if (!m) return { dau: {}, than: tho.trim() }
  const dau: Record<string, string> = {}
  for (const d of m[1].split(/\r?\n/)) {
    const k = /^([A-Za-z_][A-Za-z0-9_-]*)\s*:\s*(.*)$/.exec(d.trim())
    if (k) dau[k[1].toLowerCase()] = k[2].trim().replace(/^["']|["']$/g, '')
  }
  return { dau, than: m[2].trim() }
}
/** Tiêu đề đầu tiên dạng `# ...`, nếu có. */
export function tieuDeDau(than: string): string | null {
  const m = /^#\s+(.+)$/m.exec(than)
  return m ? m[1].trim() : null
}
export function docSkillMd(tenTep: string, tho: string): SkillDoc | LoiSkill {
  if (!tho.trim()) return { loi: 'Tệp rỗng.' }
  if (tho.length > TOI_DA_NOI_DUNG) {
    return { loi: `Tệp ${tho.length.toLocaleString('vi-VN')} ký tự, quá `
      + `${(TOI_DA_NOI_DUNG / 1000)}.000. Cắt bớt rồi nhập lại.` }
  }
  const { dau, than } = tachDau(tho)
  if (!than.trim()) return { loi: 'Tệp chỉ có phần đầu, không có nội dung.' }
  const ten = dau.ten || dau.name || dau.title || tieuDeDau(than)
    || tenTep.replace(/\.(md|markdown|txt)$/i, '').trim()
  if (!ten) return { loi: 'Không tìm được tên skill. Thêm dòng `ten:` ở đầu tệp.' }
  const maTho = dau.ma || dau.ma_skill || dau.slug || maTuTen(ten)
  if (!maHopLe(maTho)) {
    return { loi: `Không đặt được mã skill từ «${ten}». Thêm dòng \`ma:\` ở `
      + 'đầu tệp, dùng chữ thường không dấu và gạch ngang.' }
  }
  return {
    ma: maTho,
    ten: ten.slice(0, 200),
    noi_dung: than,
    agent_ma: dau.agent || dau.agent_ma || null,
  }
}

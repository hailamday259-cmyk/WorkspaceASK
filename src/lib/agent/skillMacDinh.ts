/**
 * Tự chọn skill mặc định theo tác vụ đọc được từ câu người dùng.
 *
 * Vì sao cần: người dùng không nhớ kho có skill nào, nên lần nào cũng phải
 * tự bấm chọn thì phần lớn câu sẽ chạy KHÔNG có skill — đúng thứ gây ra các
 * lỗi đã gặp: việc thiếu giờ, sai thứ tự, đọc sai sheet. Tệ hơn nữa, việc
 * tạo ra mà không có chuan_ma thì nút "giao cho AI" bị khoá, nên cả lô việc
 * nằm đó không giao được.
 *
 * BA LUẬT GIỮ CHO NÓ KHÔNG HOÁ RA LÀM BỪA:
 *
 * 1. NGƯỜI DÙNG ĐÃ CHỌN TAY THÌ KHÔNG ĐỘNG VÀO. Họ chọn là họ có ý.
 * 2. CHỈ CHỌN SKILL CÓ THẬT TRONG KHO. Kho chưa nạp thì không áp gì cả,
 *    chứ không gửi một mã trống rồi để model đoán.
 * 3. KHÔNG ÁP LẶNG LẼ. Hàm trả về cả LÝ DO, để màn chat nói ra câu này
 *    đang chạy theo skill nào. Áp lặng lẽ thì khi kết quả sai, người dùng
 *    không biết đường nào mà lần.
 *
 * Dấu hiệu đọc từ câu, không gọi model: một lượt gọi để đoán xem nên dùng
 * skill nào là một lượt tốn tiền, mà các dấu hiệu ở đây đều rõ ràng.
 */

import { boDau } from '../docSkillMd'

export interface SkillGoiY {
  ma: string
  /** Vì sao chọn skill này, nói cho người dùng nghe. */
  viSao: string
}

/** Dấu hiệu trong câu → skill. Xét theo thứ tự, câu khớp nhiều thì lấy nhiều. */
const LUAT: { ma: string; mau: RegExp; viSao: string }[] = [
  {
    // Đặt TRƯỚC lap_lich_tu_ke_hoach, nhưng cả hai cùng khớp là cố ý: skill
    // này lo đối chiếu và chia giai đoạn, skill kia lo đọc bảng thành việc.
    //
    // «ke hoach» đứng một mình là đủ rộng nhưng không rộng quá: câu có chữ
    // ấy mà không phải nhờ soạn kế hoạch thì hiếm, còn bỏ sót thì đúng lỗi
    // trong ảnh người dùng gửi — «soạn kế hoạch SEO 3 tháng» không khớp luật
    // nào, nên chat báo "không skill nào khớp" dù kho có skill lập lịch.
    ma: 'lap_ke_hoach_seo_geo',
    mau: /\b(ke hoach|timeline|lo trinh|roadmap)\b/,
    viSao: 'câu yêu cầu soạn kế hoạch hoặc đọc timeline',
  },
  {
    ma: 'lap_lich_tu_ke_hoach',
    mau: /\b(lich|timeline|len lich|soan lich|xep lich|ke hoach|tao viec|len viec|phan viec)\b/,
    viSao: 'câu yêu cầu lên lịch hoặc tạo việc',
  },
  {
    ma: 'v62_2_3_plan_tong_the',
    mau: /\b(plan tong the|ke hoach seo tong the|chien luoc seo)\b/,
    viSao: 'câu yêu cầu kế hoạch SEO tổng thể',
  },
  {
    ma: 'v62_1_4_ke_hoach_onsite',
    mau: /\bke hoach onsite|plan onsite\b/,
    viSao: 'câu yêu cầu kế hoạch onsite',
  },
  {
    ma: 'cn_technical_crawl_audit',
    mau: /\baudit (technical|ky thuat|website)|check technical|soat ky thuat\b/,
    viSao: 'câu yêu cầu audit kỹ thuật',
  },
  {
    ma: 'cn_layout_audit',
    mau: /\baudit (bo cuc|layout|giao dien)\b/,
    viSao: 'câu yêu cầu audit bố cục',
  },
  {
    ma: 'cn_onpage_fix_spec',
    mau: /\b(sua onpage|toi uu onpage|bo sua onpage)\b/,
    viSao: 'câu yêu cầu xử lý onpage',
  },
]

/** Skill luôn áp khi có tệp bảng đính kèm, dù câu nói gì. */
export const SKILL_BANG = 'doc_bang_csv_xlsx'

/** Đuôi tệp coi là bảng. */
const DUOI_BANG = ['csv', 'tsv', 'xlsx', 'xls', 'xlsm']

export function laTepBang(tenTep: string): boolean {
  const i = tenTep.lastIndexOf('.')
  return i >= 0 && DUOI_BANG.includes(tenTep.slice(i + 1).toLowerCase())
}

/**
 * Chọn skill mặc định cho một lượt chat.
 *
 * @param cau     câu người dùng gõ (chưa ghép tệp)
 * @param tenTep  tên các tệp đính kèm
 * @param coTrongKho  mã các skill ĐANG CÓ trong kho
 * @param daChon  skill người dùng tự chọn; có thì trả về rỗng
 */
export function skillMacDinh(
  cau: string,
  tenTep: readonly string[],
  coTrongKho: readonly string[],
  daChon: readonly string[] = [],
): SkillGoiY[] {
  if (daChon.length) return []
  const co = new Set(coTrongKho)
  const c = boDau(cau)
  const ra: SkillGoiY[] = []
  const them = (ma: string, viSao: string) => {
    if (co.has(ma) && !ra.some((x) => x.ma === ma)) ra.push({ ma, viSao })
  }

  if (tenTep.some(laTepBang)) them(SKILL_BANG, 'có tệp bảng đính kèm')
  for (const l of LUAT) if (l.mau.test(c)) them(l.ma, l.viSao)
  return ra
}

/** Một câu ngắn nói cho người dùng biết câu này chạy theo skill nào. */
export function cauNoiSkill(ds: readonly SkillGoiY[], ten: (ma: string) => string): string {
  if (!ds.length) return ''
  const phan = ds.map((d) => `«${ten(d.ma)}» (${d.viSao})`)
  return `Tự dùng skill ${phan.join(' và ')}. Muốn khác thì bấm + Skill để chọn tay.`
}

/**
 * Trong các skill đã dùng cho một lượt, skill nào được gắn vào từng việc?
 *
 * Việc KHÔNG có chuan_ma thì nút "giao cho AI" bị khoá, nên chỗ này quyết
 * định cả lô việc có giao được hay không.
 *
 * Bản cũ chỉ gắn khi có ĐÚNG MỘT skill. Nay tự áp skill thì một lượt thường
 * có hai — đọc bảng cộng lập lịch — nên luật cũ trả về rỗng và khoá sạch,
 * đúng cái nó định tránh.
 *
 * Luật mới: bỏ qua skill thuộc loại "đọc hiểu đầu vào" (đọc bảng), vì nó nói
 * cách ĐỌC chứ không nói tiêu chí LÀM việc; lấy skill nghề đầu tiên còn lại.
 */
const SKILL_DOC_HIEU = new Set([SKILL_BANG])

export function chuanChoViec(dsMa: readonly string[]): string | null {
  const nghe = dsMa.filter((m) => !SKILL_DOC_HIEU.has(m))
  return nghe[0] ?? dsMa[0] ?? null
}

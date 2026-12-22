import type { Agent, AgentDuAn, ChuanSkill, Nguoi } from './database.types'

/** Một dòng trên màn Agent: agent trong danh mục + bản của dự án đang xem. */
export interface DongAgent {
  agent: Agent
  /** null nghĩa là agent này CHƯA được chọn vào dự án. */
  ban: AgentDuAn | null
  nguoiPhuTrach: Nguoi | null
}

export interface DemNhanSu {
  /** Số agent đã được chọn vào dự án. */
  daChon: number
  /** Trong số đó, bao nhiêu đã có người phụ trách. */
  coNguoi: number
}

/**
 * Ghép danh mục agent với lựa chọn của một dự án.
 *
 * Trả về CẢ agent chưa được chọn, để màn hình có cái mà mời chọn thêm. Phân
 * biệt bằng ban === null chứ không lọc bớt ở đây: lọc ở đây thì màn hình muốn
 * dựng danh sách "chọn agent tham gia" lại phải tự ghép lần nữa.
 */
export function gopAgent(
  danhMuc: Agent[], cuaDuAn: AgentDuAn[], nguoi: Nguoi[] = [],
): DongAgent[] {
  const theoMa = new Map(cuaDuAn.map((a) => [a.agent_ma, a]))
  const theoNguoi = new Map(nguoi.map((n) => [n.id, n]))
  return [...danhMuc]
    .sort((a, b) => a.thu_tu - b.thu_tu)
    .map((agent) => {
      const ban = theoMa.get(agent.ma) ?? null
      return {
        agent,
        ban,
        nguoiPhuTrach: ban?.nguoi_phu_trach_id
          ? (theoNguoi.get(ban.nguoi_phu_trach_id) ?? null)
          : null,
      }
    })
}

export const daChon = (d: DongAgent) => d.ban !== null

/** "N/M vai trò đã có" trên đầu màn, theo đúng cách ảnh thiết kế đếm. */
export function demNhanSu(dong: DongAgent[]): DemNhanSu {
  const chon = dong.filter(daChon)
  return {
    daChon: chon.length,
    coNguoi: chon.filter((d) => d.nguoiPhuTrach !== null).length,
  }
}

/**
 * Luồng (chuẩn nghề) mà dự án dùng được: chuẩn nào thuộc về một agent ĐÃ ĐƯỢC
 * CHỌN vào dự án.
 *
 * Quan hệ này có thật trong dữ liệu, không phải suy đoán: mỗi tệp SKILL.md tự
 * khai "Agent: **Chiến lược SEO**", và scripts/nap-chuan.mjs đổ vào cột
 * agent_ma. Chuẩn không khai agent (agent_ma null) thì KHÔNG hiện ở đây — nói
 * nó dùng được là nói không có căn cứ.
 */
export function luongChoDuAn(dong: DongAgent[], chuan: ChuanSkill[]): ChuanSkill[] {
  const co = new Set(dong.filter(daChon).map((d) => d.agent.ma))
  return chuan.filter((c) => c.dang_dung && c.agent_ma !== null && co.has(c.agent_ma))
}

/** Gom theo nhóm để màn hình xếp thành cụm, giữ nguyên thứ tự trong nhóm. */
export function gomTheoNhom(dong: DongAgent[]): { nhom: string; dong: DongAgent[] }[] {
  const ra: { nhom: string; dong: DongAgent[] }[] = []
  for (const d of dong) {
    const cuoi = ra[ra.length - 1]
    if (cuoi && cuoi.nhom === d.agent.nhom) cuoi.dong.push(d)
    else ra.push({ nhom: d.agent.nhom, dong: [d] })
  }
  return ra
}

export const TEN_NHOM: Record<string, string> = {
  dieu_phoi: 'Điều phối',
  seo: 'SEO',
  ads: 'Quảng cáo',
  noi_bo: 'Nội bộ',
}

/**
 * Ai được phép nhận vai trò agent ở dự án này.
 *
 * Chỉ thành viên của dự án, và không phải tài khoản chỉ xem. Bản đầu đổ cả
 * bảng nguoi vào ô chọn: kiểm bằng trình duyệt thì thấy nó mời giao vai trò
 * cho một tài khoản chỉ xem và cho người không ở trong dự án. Giao như thế thì
 * trên màn hình trông như đã có người, mà người đó không mở nổi việc ra làm —
 * và con số "N/M vai trò đã có" thành ra nói dối.
 */
export function aiNhanDuoc(
  nguoi: Nguoi[], thanhVien: { nguoi_id: string }[],
): Nguoi[] {
  const trong = new Set(thanhVien.map((t) => t.nguoi_id))
  return nguoi.filter((n) => trong.has(n.id) && n.vai_tro !== 'chi_xem')
}

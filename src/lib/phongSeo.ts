import type { Agent, ChuanSkill, Viec } from './database.types'
import type { DongAgent } from './agentDuAn'
import { daChon } from './agentDuAn'

/**
 * Phòng làm việc CHÍNH LÀ agent đã tham gia dự án.
 *
 * Tên phòng trong bản thiết kế — Chiến lược SEO, Content, Offpage, Technical,
 * Chuyển đổi — trùng đúng danh mục agent, nên không cần bảng "phong" riêng.
 * Dựng bảng mới chỉ để chứa lại cùng những cái tên ấy là đẻ ra hai nơi phải
 * sửa song song, rồi một ngày chúng lệch nhau.
 */
export function phongCuaDuAn(dong: DongAgent[]): Agent[] {
  return dong.filter(daChon).map((d) => d.agent)
}

/**
 * Việc thuộc về một phòng.
 *
 * Đường nối: viec.chuan_ma → chuan_skill.agent_ma → agent.ma. Chuẩn nghề tự
 * khai agent của nó trong tệp SKILL.md, nên quan hệ này có thật trong dữ liệu.
 * Việc KHÔNG gắn chuẩn nào thì không thuộc phòng nào — xếp bừa vào một phòng
 * là nói sai ai chịu trách nhiệm.
 */
export function viecCuaPhong(
  viec: Viec[], chuan: ChuanSkill[], agentMa: string,
): Viec[] {
  const cua = new Set(
    chuan.filter((c) => c.agent_ma === agentMa).map((c) => c.ma),
  )
  return viec.filter((v) => v.chuan_ma !== null && cua.has(v.chuan_ma))
}

/** Việc của dự án mà không chuẩn nào nhận, nên không phòng nào nhận. */
export function viecKhongPhong(viec: Viec[], chuan: ChuanSkill[]): Viec[] {
  const coAgent = new Set(
    chuan.filter((c) => c.agent_ma !== null).map((c) => c.ma),
  )
  return viec.filter((v) => v.chuan_ma === null || !coAgent.has(v.chuan_ma))
}

export type BoLoc = 'mo' | 'chua_giao' | 'can_duyet' | 'qua_han'

/** Việc đã đóng: xong hoặc huỷ. Không tính vào "việc mở" và không tính trễ. */
const DA_DONG = new Set(['xong', 'huy'])

/**
 * Lọc theo dải thẻ trên màn.
 *
 * "Quá hạn" lấy mốc là HẾT ngày hạn, nên đúng ngày hạn chưa tính là quá —
 * giống cách tomTatViec đếm việc trễ, để hai màn không chỏi nhau.
 */
export function locPhong(viec: Viec[], bo: BoLoc, homNay: string): Viec[] {
  switch (bo) {
    case 'mo':
      return viec.filter((v) => !DA_DONG.has(v.trang_thai))
    case 'chua_giao':
      return viec.filter((v) => !DA_DONG.has(v.trang_thai) && v.nguoi_lam_id === null)
    case 'can_duyet':
      return viec.filter((v) => v.trang_thai === 'cho_nguoi')
    case 'qua_han':
      return viec.filter(
        (v) => !DA_DONG.has(v.trang_thai) && v.han !== null && v.han < homNay,
      )
  }
}

export interface TheLoc { id: BoLoc; nhan: string; so: number }

export function theLoc(viec: Viec[], homNay: string): TheLoc[] {
  const d = (b: BoLoc) => locPhong(viec, b, homNay).length
  return [
    { id: 'mo', nhan: 'Tất cả việc mở', so: d('mo') },
    { id: 'chua_giao', nhan: 'Chưa giao người', so: d('chua_giao') },
    { id: 'can_duyet', nhan: 'Cần duyệt', so: d('can_duyet') },
    { id: 'qua_han', nhan: 'Quá hạn', so: d('qua_han') },
  ]
}

/** Nhãn và màu cho một việc trên danh sách phòng. */
export function theViec(v: Viec, homNay: string): { nhan: string; tone?: string } {
  if (v.trang_thai === 'cho_nguoi') return { nhan: 'Chờ duyệt', tone: 'violet' }
  if (v.trang_thai === 'ai_dang_chay') return { nhan: 'AI đang chạy', tone: 'sky' }
  if (v.trang_thai === 'dang_dung') return { nhan: 'Đang dừng', tone: 'amber' }
  if (v.trang_thai === 'xong') return { nhan: 'Xong', tone: 'emerald' }
  if (v.trang_thai === 'huy') return { nhan: 'Đã huỷ' }
  // Quá hạn đè lên "Cần làm"/"Đang làm": đó mới là thứ cần nhìn thấy trước.
  if (v.han !== null && v.han < homNay) return { nhan: 'Quá hạn', tone: 'red' }
  if (v.trang_thai === 'dang_lam') return { nhan: 'Đang làm', tone: 'sky' }
  return { nhan: 'Cần làm' }
}

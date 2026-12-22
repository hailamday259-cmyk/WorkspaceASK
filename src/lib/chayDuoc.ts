/**
 * Một việc có cho AI chạy được không, và nếu không thì vì sao.
 *
 * Để ở đây, không để trong component, vì giờ có hai chỗ hỏi cùng câu hỏi này:
 * nút trên từng dòng, và ô chọn để chạy hàng loạt. Hai chỗ mà hai điều kiện thì
 * người dùng tích được một việc rồi bấm chạy mới biết nó không chạy được — còn
 * tệ hơn không cho tích.
 *
 * Hàm thuần, không đụng React, để kiểm được bằng bộ kiểm chứ không phải bằng mắt.
 *
 * LƯU Ý: đây chỉ là điều kiện để HIỆN nút và ô chọn. Chặn thật nằm ở hàm
 * lam-viec và ở RLS của Postgres. Ẩn nút không phải là bảo vệ.
 */
import { aiLamDuoc } from './loiNhac'
import type { ChuanSkill, Nguoi } from './database.types'
import type { TaskHinh } from './ganDuLieu'

export type LyDoKhongChay =
  | 'demo'
  | 'thieu_id'
  | 'khong_co_buoc'
  | 'khong_biet_buoc'
  | 'nguoi_lam'
  | 'khong_du_quyen'

export const NHAN_LY_DO: Record<LyDoKhongChay, string> = {
  demo: 'Chế độ demo không gọi được máy chủ.',
  thieu_id: 'Việc này chưa có trong cơ sở dữ liệu.',
  khong_co_buoc: 'Việc chưa gắn bước chuẩn nào.',
  khong_biet_buoc: 'Không tìm thấy bước chuẩn này trong kho skill.',
  nguoi_lam: 'Bước này người làm, không phải AI.',
  khong_du_quyen: 'Chỉ người được giao việc, quản lý hoặc quản trị mới giao cho AI chạy.',
}

export interface BoiCanhChay {
  demo: boolean
  toi: Pick<Nguoi, 'id' | 'vai_tro'> | null
  chuan: ChuanSkill[]
}

export interface KetLuanChay {
  chay: boolean
  /** null khi chạy được. */
  ly_do: LyDoKhongChay | null
  /** Bước chuẩn đã tra được, để chỗ gọi khỏi tra lại. */
  buoc: ChuanSkill | null
}

/**
 * Quyền ở đây tự tính chứ không gọi quyen() trong auth.tsx: quyen() trả về cờ
 * cho giao diện nói chung, còn ở đây cần đúng một câu hỏi — người này có được
 * giao việc NÀY cho AI không — và câu trả lời phải khớp từng chữ với điều kiện
 * trong hàm lam-viec, nếu không thì nút hiện mà máy chủ từ chối.
 */
export function chayDuoc(t: TaskHinh, bc: BoiCanhChay): KetLuanChay {
  const khong = (ly_do: LyDoKhongChay, buoc: ChuanSkill | null = null): KetLuanChay =>
    ({ chay: false, ly_do, buoc })

  if (bc.demo) return khong('demo')
  if (!t.id) return khong('thieu_id')
  if (!t.chuan_ma) return khong('khong_co_buoc')

  const buoc = bc.chuan.find((c) => c.ma === t.chuan_ma) ?? null
  if (!buoc) return khong('khong_biet_buoc')
  if (!aiLamDuoc(buoc.noi_dung)) return khong('nguoi_lam', buoc)

  const vai = bc.toi?.vai_tro
  const duoc =
    vai === 'quan_tri' ||
    vai === 'quan_ly' ||
    (vai === 'nhan_vien' && !!bc.toi && t.nguoi_lam_id === bc.toi.id)
  if (!duoc) return khong('khong_du_quyen', buoc)

  return { chay: true, ly_do: null, buoc }
}

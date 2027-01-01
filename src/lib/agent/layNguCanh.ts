/**
 * Đi lấy dữ liệu cho khối ngữ cảnh.
 *
 * Tách khỏi nguCanh.ts để chỗ dựng chuỗi vẫn là hàm thuần, kiểm được bằng
 * npm test mà không cần máy chủ. Tệp này chỉ làm việc đọc.
 *
 * HỎNG THÌ BỎ QUA, KHÔNG CHẶN. Ngữ cảnh là thứ làm câu trả lời tốt hơn, chứ
 * không phải thứ bắt buộc để chat chạy. Đọc hỏng mà chặn cả lượt chat thì
 * một cái RLS chặt tay ở bảng kpi cũng đủ làm app câm.
 */

import { coSupabase, db } from '../supabase'
import type { DuAn, Kpi, Viec } from '../database.types'
import { doanDuAn, dungNguCanh, TOI_DA_VIEC, type DuLieuNguCanh } from './nguCanh'

/** Trạng thái coi là "đang mở". Giữ khớp với locPhong của Bảng việc. */
const DANG_MO = ['chua_lam', 'dang_lam', 'ai_dang_chay', 'cho_nguoi', 'dang_dung']

export async function layNguCanh(cau: string): Promise<string> {
  if (!coSupabase) return ''
  try {
    const s = db()
    const { data: dsDuAn } = await s.from('du_an')
      .select('id,ma,ten,ten_mien,ngay_bat_dau,ngay_ket_thuc')
      .eq('dang_chay', true).order('ten').limit(60)
    const duAn = (dsDuAn ?? []) as unknown as (DuAn & { ten_mien: string | null })[]
    if (!duAn.length) return ''

    const tt = doanDuAn(cau, duAn)
    const d: DuLieuNguCanh = {
      duAn: duAn.map((p) => ({
        ma: p.ma, ten: p.ten, ten_mien: p.ten_mien,
        ngay_bat_dau: p.ngay_bat_dau, ngay_ket_thuc: p.ngay_ket_thuc,
      })),
      duAnTrongTam: tt ? { ma: tt.ma, ten: tt.ten } : null,
    }

    // Kho tệp và hàng đợi đọc được ở mọi lượt: RLS đã lọc theo phòng, và
    // chúng không phụ thuộc vào việc đoán ra dự án nào.
    const [rTep, rHd] = await Promise.all([
      s.from('tep').select('ten').order('tao_luc', { ascending: false }).limit(30),
      s.from('hang_doi_agent').select('trang_thai').limit(500),
    ])
    if (rTep.data) d.tep = (rTep.data as { ten: string }[]).map((x) => x.ten)
    if (rHd.data) {
      const dem: Record<string, number> = {}
      for (const h of rHd.data as { trang_thai: string }[]) {
        dem[h.trang_thai] = (dem[h.trang_thai] ?? 0) + 1
      }
      d.hangDoi = dem
    }

    if (tt) {
      // +1 để biết danh sách có BỊ CẮT hay không. Lấy đúng TOI_DA_VIEC thì
      // không phân biệt được "vừa đủ" với "còn nữa", và khối sẽ im lặng nói
      // thiếu — đúng thứ làm model kết luận sai về chỗ trống trong lịch.
      const [rViec, rKpi, rHs] = await Promise.all([
        s.from('viec').select('ten,trang_thai,bat_dau,han')
          .eq('du_an_id', tt.id).in('trang_thai', DANG_MO)
          .order('bat_dau', { ascending: true, nullsFirst: false })
          .limit(TOI_DA_VIEC + 1),
        s.from('kpi').select('ten,moc,don_vi').eq('du_an_id', tt.id).limit(30),
        s.from('ho_so_du_an').select('muc_ma,trang_thai').eq('du_an_id', tt.id).limit(40),
      ])
      d.viecDangMo = (rViec.data ?? []) as unknown as Viec[]
      d.kpi = (rKpi.data ?? []) as unknown as Kpi[]
      d.mucHoSo = ((rHs.data ?? []) as { muc_ma: string; trang_thai: string }[])
        .map((h) => `${h.muc_ma} · ${h.trang_thai}`)
    }

    return dungNguCanh(d)
  } catch {
    // Không ném: xem ghi chú đầu tệp.
    return ''
  }
}

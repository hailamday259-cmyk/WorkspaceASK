import { useAuth } from '../lib/auth'
import * as Q from '../lib/queries'
import type { LocViec } from '../lib/queries'
import { useQuery } from './useQuery'

/** Các hook dưới đây chỉ gọi mạng khi KHÔNG ở chế độ demo.
 *  Ở chế độ demo chúng trả về dữ liệu rỗng và màn hình dùng dữ liệu mẫu. */

export function useDuAn() {
  const { demo } = useAuth()
  return useQuery(() => Q.layDuAn(), [], !demo, ['du_an', 'khach_hang'])
}

export function useNguoi() {
  const { demo } = useAuth()
  return useQuery(() => Q.layNguoi(), [], !demo, ['nguoi'])
}

export function useViec(loc: LocViec = {}) {
  const { demo } = useAuth()
  const khoa = JSON.stringify(loc)
  return useQuery(() => Q.layViec(loc), [khoa], !demo, ['viec', 'du_an', 'nguoi'])
}

export function useViecCuaToi() {
  const { demo, toi } = useAuth()
  return useQuery(
    () => Q.layViec({ nguoiLamId: toi!.id }),
    [toi?.id],
    !demo && !!toi,
  )
}

/**
 * Không chặn theo vai trò ở đây. RLS đã lọc đúng: quản lý và quản trị thấy
 * mọi đề xuất, nhân viên chỉ thấy đề xuất của chính mình. Chặn thêm ở đây
 * khiến người gửi không thấy đề xuất mình vừa gửi đi đâu.
 */
export function useDeXuatChoDuyet() {
  const { demo, toi } = useAuth()
  return useQuery(() => Q.layDeXuatChoDuyet(), [toi?.id], !demo && !!toi, ['de_xuat_lich', 'viec'])
}

export function useHoTroChoToi() {
  const { demo, toi } = useAuth()
  return useQuery(() => Q.layHoTroChoToi(toi!.id), [toi?.id], !demo && !!toi, ['viec'])
}

export function useKpi(duAnId?: string) {
  const { demo } = useAuth()
  return useQuery(() => Q.layKpi(duAnId), [duAnId], !demo, ['kpi', 'du_an'])
}

export function usePhienChat() {
  const { demo } = useAuth()
  return useQuery(() => Q.layPhienKemDem(), [], !demo, ['tien_trinh'])
}

export function useNhatKy(gioiHan = 100, nguoiId?: string) {
  const { demo } = useAuth()
  return useQuery(() => Q.layNhatKy(gioiHan, nguoiId), [gioiHan, nguoiId], !demo, ['nhat_ky'])
}

export function useChuan() {
  const { demo } = useAuth()
  return useQuery(() => Q.layChuan(), [], !demo, ['chuan_skill'])
}

export function useBaiHoc() {
  const { demo } = useAuth()
  return useQuery(() => Q.layBaiHoc(), [], !demo, ['bai_hoc'])
}

export function useDinhMuc() {
  const { demo } = useAuth()
  return useQuery(() => Q.layDinhMuc(), [], !demo)
}

/** KPI kèm số thực tế đã nhập. Tách khỏi useKpi vì nhiều màn chỉ cần danh sách
 *  KPI, không cần kéo thêm bảng số liệu. */
export function useKpiKemSo(duAnId?: string) {
  const { demo } = useAuth()
  return useQuery(
    async () => {
      const kpi = await Q.layKpi(duAnId)
      const thucTe = kpi.length ? await Q.layKpiThucTe(kpi.map((k) => k.id)) : []
      return { kpi, thucTe }
    },
    [duAnId],
    !demo,
  )
}

/** Danh mục các mục La bàn. Dùng chung mọi dự án nên không phụ thuộc dự án nào. */
export function useMucHoSo() {
  const { demo } = useAuth()
  return useQuery(() => Q.layMucHoSo(), [], !demo)
}

/** Nội dung La bàn của MỘT dự án. Chưa chọn dự án thì không gọi mạng. */
export function useHoSoDuAn(duAnId: string | null) {
  const { demo } = useAuth()
  return useQuery(() => Q.layHoSoDuAn(duAnId!), [duAnId], !demo && !!duAnId, ['ho_so_du_an'])
}

/** Danh mục agent. Dùng chung mọi dự án nên không phụ thuộc dự án nào. */
export function useAgent() {
  const { demo } = useAuth()
  return useQuery(() => Q.layAgent(), [], !demo, ['agent'])
}

/** Agent đã chọn vào MỘT dự án. Chưa chọn dự án thì không gọi mạng. */
export function useAgentDuAn(duAnId: string | null) {
  const { demo } = useAuth()
  return useQuery(() => Q.layAgentDuAn(duAnId!), [duAnId], !demo && !!duAnId, ['agent', 'du_an'])
}

/** Thành viên của MỘT dự án. Chưa chọn dự án thì không gọi mạng. */
export function useThanhVien(duAnId: string | null) {
  const { demo } = useAuth()
  return useQuery(() => Q.layThanhVien(duAnId!), [duAnId], !demo && !!duAnId, ['du_an', 'nguoi'])
}

/** Danh sách khách hàng. RLS đã lọc: ai đăng nhập cũng đọc được. */
export function useKhachHang() {
  const { demo } = useAuth()
  return useQuery(() => Q.layKhachHang(), [], !demo, ['khach_hang', 'du_an'])
}

/** Hồ sơ La bàn của MỌI dự án, để tính tiến độ La bàn từng khách. */
export function useHoSoTatCa() {
  const { demo } = useAuth()
  return useQuery(() => Q.layHoSoTatCa(), [], !demo, ['ho_so_du_an', 'du_an'])
}

/** Hạn mức AI đọc được ở lần gọi model gần nhất. */
export function useHanMuc() {
  const { demo } = useAuth()
  return useQuery(() => Q.hanMucMoiNhat(), [], !demo, ['han_muc_ai'])
}

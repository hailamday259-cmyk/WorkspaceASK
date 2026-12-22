import { useAuth } from '../lib/auth'
import * as Q from '../lib/queries'
import type { LocViec } from '../lib/queries'
import { useQuery } from './useQuery'

/** Các hook dưới đây chỉ gọi mạng khi KHÔNG ở chế độ demo.
 *  Ở chế độ demo chúng trả về dữ liệu rỗng và màn hình dùng dữ liệu mẫu. */

export function useDuAn() {
  const { demo } = useAuth()
  return useQuery(() => Q.layDuAn(), [], !demo)
}

export function useNguoi() {
  const { demo } = useAuth()
  return useQuery(() => Q.layNguoi(), [], !demo)
}

export function useViec(loc: LocViec = {}) {
  const { demo } = useAuth()
  const khoa = JSON.stringify(loc)
  return useQuery(() => Q.layViec(loc), [khoa], !demo)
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
  return useQuery(() => Q.layDeXuatChoDuyet(), [toi?.id], !demo && !!toi)
}

export function useHoTroChoToi() {
  const { demo, toi } = useAuth()
  return useQuery(() => Q.layHoTroChoToi(toi!.id), [toi?.id], !demo && !!toi)
}

export function useKpi(duAnId?: string) {
  const { demo } = useAuth()
  return useQuery(() => Q.layKpi(duAnId), [duAnId], !demo)
}

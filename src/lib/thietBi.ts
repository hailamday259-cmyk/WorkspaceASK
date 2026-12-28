/**
 * Nhận diện thiết bị đang dùng app.
 *
 * Mỗi trình duyệt tự sinh một khoá ngẫu nhiên và giữ trong localStorage, rồi
 * khai lên bảng `thiet_bi` mỗi lần mở app. Nhờ vậy màn Người dùng trả lời
 * được câu "tài khoản này đang mở ở những máy nào", và thu hồi được máy lạ.
 *
 * BA ĐIỀU PHẢI NÓI THẲNG, vì nếu hiểu nhầm thì tưởng mình an toàn hơn thực tế:
 *
 * 1. Mọi thông tin máy ở đây do TRÌNH DUYỆT TỰ KHAI. User-Agent giả được, nên
 *    bảng này để nhận ra máy lạ bằng mắt, KHÔNG phải hàng rào an ninh.
 * 2. Xoá dữ liệu duyệt web là mất khoá máy, lần sau vào sẽ thành một máy mới.
 *    Chấp nhận được: bảng này để nhìn và thu hồi, không để định danh.
 * 3. Thu hồi ở đây đăng xuất trình duyệt đó KHỎI APP. Nó KHÔNG huỷ refresh
 *    token của Supabase — muốn cắt sạch thì quản trị phải đăng xuất tài khoản
 *    đó trong bảng điều khiển Supabase. Màn Người dùng nói rõ điều này.
 */

const KHOA = 'ask.thiet_bi'

/** Khoá máy của trình duyệt này, sinh một lần rồi giữ nguyên. */
export function maThietBi(): string {
  try {
    const cu = localStorage.getItem(KHOA)
    if (cu) return cu
    const moi = (globalThis.crypto?.randomUUID?.() ?? `m${Date.now()}${Math.random()}`)
    localStorage.setItem(KHOA, moi)
    return moi
  } catch {
    // Trình duyệt chặn localStorage (chế độ ẩn danh chặt, hoặc iframe). Vẫn
    // trả về một khoá để app chạy tiếp — chỉ là lần sau sẽ thành máy khác.
    return 'khong-luu-duoc'
  }
}

export interface MoTaThietBi {
  ma_thiet_bi: string
  trinh_duyet: string
  he_dieu_hanh: string
  man_hinh: string
  tac_nhan: string
}

/** Đoán tên trình duyệt từ User-Agent. Thứ tự quan trọng: Edge và Chrome đều
 *  có chữ "Chrome", Safari có trong UA của mọi trình duyệt nền WebKit. */
export function docTrinhDuyet(ua: string): string {
  if (/Edg\//.test(ua)) return 'Edge'
  if (/OPR\/|Opera/.test(ua)) return 'Opera'
  if (/Firefox\//.test(ua)) return 'Firefox'
  if (/Chrome\//.test(ua)) return 'Chrome'
  if (/Safari\//.test(ua)) return 'Safari'
  return 'Không rõ'
}

export function docHeDieuHanh(ua: string): string {
  if (/iPhone|iPad|iPod/.test(ua)) return 'iOS'
  if (/Android/.test(ua)) return 'Android'
  if (/Windows/.test(ua)) return 'Windows'
  if (/Mac OS X|Macintosh/.test(ua)) return 'macOS'
  if (/Linux/.test(ua)) return 'Linux'
  return 'Không rõ'
}

export function moTaMay(): MoTaThietBi {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent
  const mh = typeof screen === 'undefined' ? '' : `${screen.width}×${screen.height}`
  return {
    ma_thiet_bi: maThietBi(),
    trinh_duyet: docTrinhDuyet(ua),
    he_dieu_hanh: docHeDieuHanh(ua),
    man_hinh: mh,
    // Cắt ngắn: User-Agent dài cả trăm ký tự và phần đuôi không nói thêm gì.
    tac_nhan: ua.slice(0, 300),
  }
}

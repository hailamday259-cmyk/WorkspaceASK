/**
 * Báo cho mọi màn đang mở biết rằng một bảng vừa đổi.
 *
 * VÌ SAO CẦN: mỗi màn tự gọi dữ liệu của mình bằng useQuery, và không màn nào
 * biết màn khác vừa ghi gì. Nên khi duyệt đề xuất của AI ở ô chat Trang chủ,
 * việc được tạo thật trong CSDL, nhưng Bảng việc, Danh sách dự án và Khách
 * hàng vẫn hiện số cũ cho tới khi người dùng tải lại trang. Người dùng nhìn
 * thấy "Đã tạo 5 việc" rồi sang Bảng việc thấy trống — tưởng là hỏng.
 *
 * CÁCH LÀM: một cái loa nhỏ trong bộ nhớ. Nơi nào ghi thì gọi baoDoi với tên
 * các bảng đã đụng tới; useQuery nào có nghe bảng đó thì tự tải lại.
 *
 * KHÔNG dùng để truyền dữ liệu. Chỉ truyền TÊN BẢNG đã đổi, rồi mỗi màn tự
 * hỏi lại CSDL theo quyền của chính nó. Nếu bắn dữ liệu đi kèm, một màn có
 * thể hiện bản ghi mà RLS vốn không cho tài khoản ấy xem.
 *
 * Đây là loa trong MỘT trình duyệt, không phải đồng bộ nhiều máy: người khác
 * ngồi máy khác vẫn phải tự tải lại. Làm đồng bộ nhiều máy cần Realtime của
 * Supabase, chưa dựng.
 */

export type BangDuLieu =
  | 'viec' | 'du_an' | 'khach_hang' | 'nguoi' | 'ngay_nghi'
  | 'de_xuat_lich' | 'ho_so_du_an' | 'kpi' | 'agent' | 'nhat_ky'
  | 'tien_trinh' | 'han_muc_ai' | 'chuan_skill' | 'bai_hoc'

type Nghe = (bang: readonly BangDuLieu[]) => void

const dsNghe = new Set<Nghe>()

/** Đăng ký nghe. Trả về hàm huỷ đăng ký — PHẢI gọi khi màn đóng, kẻo rò. */
export function nghoDoi(f: Nghe): () => void {
  dsNghe.add(f)
  return () => { dsNghe.delete(f) }
}

/**
 * Báo rằng các bảng này vừa đổi.
 *
 * Chép danh sách người nghe ra trước khi gọi: một người nghe có thể huỷ đăng
 * ký ngay trong lúc chạy (màn đóng vì dữ liệu mới), mà sửa Set đang duyệt thì
 * người nghe sau có thể bị bỏ sót.
 */
export function baoDoi(...bang: BangDuLieu[]): void {
  if (!bang.length) return
  for (const f of [...dsNghe]) {
    // Một màn ném lỗi thì không được làm các màn còn lại mất tin.
    try { f(bang) } catch { /* bỏ qua, màn đó tự lo */ }
  }
}

/** Có bảng nào trong `moc` nằm trong `doi` không. */
export function coTrung(moc: readonly BangDuLieu[], doi: readonly BangDuLieu[]): boolean {
  return moc.some((m) => doi.includes(m))
}

/** Chỉ dùng trong bộ kiểm: xoá sạch người nghe giữa các ca kiểm. */
export function _xoaHetNghe(): void { dsNghe.clear() }

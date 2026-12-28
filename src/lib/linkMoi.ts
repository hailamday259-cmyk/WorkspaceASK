/**
 * Bắt loại link mà người dùng vừa bấm để vào app.
 *
 * Supabase gửi lời mời dưới dạng link về app kèm mẩu băm:
 *
 *   https://app.cua.ban/#access_token=...&refresh_token=...&type=invite
 *
 * ĐỌC NGAY LÚC TẢI MÔ-ĐUN, và mô-đun này được supabase.ts nhập ở dòng đầu.
 * Vì supabase-js bật detectSessionInUrl: nó tự nuốt mẩu băm đó để dựng phiên
 * rồi XOÁ khỏi thanh địa chỉ. Đọc sau là không còn gì để đọc, và app sẽ thả
 * người được mời vào thẳng màn làm việc mà chưa hề đặt mật khẩu — lần sau họ
 * không đăng nhập lại được, phải xin mời lại từ đầu.
 *
 * 'invite'   — người mới, chưa từng có mật khẩu.
 * 'recovery' — quên mật khẩu, đặt lại.
 * Cả hai đều phải qua màn đặt mật khẩu, nên xử như nhau.
 *
 * Mẩu băm cũng có thể mang LỖI thay vì mã:
 *
 *   #error=access_denied&error_code=otp_expired&error_description=...
 *
 * Phải bắt nốt. Không bắt thì app chỉ hiện màn đăng nhập trống trơn, người
 * được mời không biết vì sao vào không được, và quản trị cũng không biết là
 * phải mời lại.
 */

export type LoaiLink = 'invite' | 'recovery' | null

function doc(): LoaiLink {
  if (typeof window === 'undefined') return null
  const bam = window.location.hash.replace(/^#/, '')
  if (!bam) return null
  const t = new URLSearchParams(bam).get('type')
  return t === 'invite' || t === 'recovery' ? t : null
}

function docLoi(): string | null {
  if (typeof window === 'undefined') return null
  const t = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const ma = t.get('error_code')
  if (!ma && !t.get('error')) return null
  // Dịch sang tiếng Việt kèm cách gỡ, thay vì ném nguyên câu tiếng Anh của
  // Supabase ra màn. otp_expired là trường hợp gặp nhiều nhất: link mời chỉ
  // dùng được MỘT LẦN, nên bấm lại lần hai luôn ra lỗi này.
  if (ma === 'otp_expired') {
    return 'Link mời này đã hết hạn hoặc đã dùng rồi — mỗi link chỉ dùng '
      + 'được một lần. Nhờ quản trị gửi lại lời mời mới.'
  }
  if (ma === 'access_denied') {
    return 'Link mời không còn dùng được. Nhờ quản trị gửi lại lời mời mới.'
  }
  const mo = t.get('error_description')
  return mo ? `Link mời báo lỗi: ${mo.replace(/\+/g, ' ')}` : 'Link mời không dùng được.'
}

let loai: LoaiLink = doc()
let loi: string | null = docLoi()

/** Loại link đã vào app, hoặc null nếu vào bằng đường thường. */
export function loaiLinkMoi(): LoaiLink {
  return loai
}

/** Lý do link mời không dùng được, viết sẵn bằng tiếng Việt. */
export function loiLinkMoi(): string | null {
  return loi
}

/** Gọi sau khi đã đặt mật khẩu xong, để app thôi chắn màn. */
export function xongLinkMoi(): void {
  loai = null
  loi = null
}

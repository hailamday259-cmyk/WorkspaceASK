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
 */

export type LoaiLink = 'invite' | 'recovery' | null

function doc(): LoaiLink {
  if (typeof window === 'undefined') return null
  const bam = window.location.hash.replace(/^#/, '')
  if (!bam) return null
  const t = new URLSearchParams(bam).get('type')
  return t === 'invite' || t === 'recovery' ? t : null
}

let loai: LoaiLink = doc()

/** Loại link đã vào app, hoặc null nếu vào bằng đường thường. */
export function loaiLinkMoi(): LoaiLink {
  return loai
}

/** Gọi sau khi đã đặt mật khẩu xong, để app thôi chắn màn. */
export function xongLinkMoi(): void {
  loai = null
}

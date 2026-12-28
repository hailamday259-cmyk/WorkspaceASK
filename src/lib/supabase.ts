import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { bocBao } from './baoGhi'
// Nhập TRƯỚC khi createClient chạy: mô-đun này phải đọc mẩu băm của link mời
// trước khi supabase-js nuốt mất. Xem đầu linkMoi.ts.
import './linkMoi'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
// Supabase đã đổi sang hệ khoá mới: "publishable key" (sb_publishable_...)
// thay cho "anon key" (eyJ... dạng JWT). Nhận cả hai tên biến để khỏi phải
// sửa cấu hình đã khai ở Cloudflare khi đổi sang khoá mới.
const anonKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

/**
 * Khi chưa khai báo VITE_SUPABASE_URL và khoá publishable, app chạy
 * ở CHẾ ĐỘ DEMO: dùng dữ liệu mẫu trong seodoData.ts, không gọi mạng,
 * không cần đăng nhập. Cắm biến môi trường vào là tự chuyển sang dữ liệu thật.
 */
export const coSupabase = Boolean(url && anonKey)

export const supabase: SupabaseClient | null = coSupabase
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

/** Dùng trong nhánh code chỉ chạy khi đã có Supabase. */
/**
 * Client đã bọc. Bọc ngay khi tải mô-đun, chứ không đợi lần gọi db() đầu
 * tiên, để mọi đường đi tới CSDL — kể cả __sb phơi ra cho bộ kiểm — đều là
 * cùng một client, cùng một hành vi.
 */
const daBoc: SupabaseClient | null = supabase ? (bocBao(supabase) as SupabaseClient) : null

/**
 * Client đã bọc, để mọi lệnh ghi tự báo cho các màn khác tải lại. Bọc một lần
 * rồi dùng lại — bọc mới mỗi lần gọi thì tốn, mà cũng khó lần khi gỡ lỗi.
 */
export function db(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Chưa cấu hình Supabase. Đặt VITE_SUPABASE_URL và ' +
        'VITE_SUPABASE_PUBLISHABLE_KEY trong .env.local.',
    )
  }
  return daBoc as SupabaseClient
}

// CHỈ khi chạy vite dev: phơi client ra window để bộ kiểm trình duyệt bắn được
// sự kiện làm mới token — đúng thứ Supabase tự làm khi tab sáng lại. Bản dựng
// cho người dùng (import.meta.env.DEV = false) không có dòng này.
if (import.meta.env.DEV && daBoc) {
  ;(window as unknown as Record<string, unknown>).__sb = daBoc
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * Khi chưa khai báo VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY, app chạy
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
export function db(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Chưa cấu hình Supabase. Đặt VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong .env.local.',
    )
  }
  return supabase
}

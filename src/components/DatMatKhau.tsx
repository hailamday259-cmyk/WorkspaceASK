import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { xongLinkMoi } from '../lib/linkMoi'

/**
 * Màn đặt mật khẩu cho người vừa bấm link mời, hoặc link đặt lại mật khẩu.
 *
 * Lúc này họ ĐÃ có phiên đăng nhập — link mời của Supabase dựng phiên ngay.
 * Nhưng họ chưa có mật khẩu, nên nếu thả thẳng vào app thì lần sau không
 * đăng nhập lại được. Vì vậy màn này chắn trước, và không có nút bỏ qua.
 */
export function DatMatKhau({ xong }: { xong: () => void }) {
  const [mk, setMk] = useState('')
  const [mk2, setMk2] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [dangGui, setDangGui] = useState(false)

  async function gui(e: FormEvent) {
    e.preventDefault()
    setLoi(null)
    // Supabase mặc định đòi 6 ký tự. Chặn ở đây để báo bằng tiếng Việt
    // ngay, thay vì để họ bấm rồi nhận câu tiếng Anh.
    if (mk.length < 8) return setLoi('Mật khẩu cần ít nhất 8 ký tự.')
    if (mk !== mk2) return setLoi('Hai ô mật khẩu chưa giống nhau.')
    setDangGui(true)
    const { error } = await supabase!.auth.updateUser({ password: mk })
    setDangGui(false)
    if (error) return setLoi(error.message)
    xongLinkMoi()
    xong()
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <form
        onSubmit={gui}
        className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <h1 className="text-[17px] font-semibold text-zinc-900 dark:text-zinc-100">
          Đặt mật khẩu
        </h1>
        <p className="mt-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
          Lời mời đã nhận. Đặt mật khẩu để lần sau tự đăng nhập được.
        </p>

        <label className="mt-4 block text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
          Mật khẩu mới
          <input
            type="password"
            autoComplete="new-password"
            value={mk}
            onChange={(e) => setMk(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13.5px] text-zinc-900 outline-none transition focus:border-ask-600 focus:ring-2 focus:ring-ask-600/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          />
        </label>

        <label className="mt-3 block text-[12.5px] font-medium text-zinc-700 dark:text-zinc-300">
          Gõ lại cho chắc
          <input
            type="password"
            autoComplete="new-password"
            value={mk2}
            onChange={(e) => setMk2(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13.5px] text-zinc-900 outline-none transition focus:border-ask-600 focus:ring-2 focus:ring-ask-600/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          />
        </label>

        {loi && (
          <p
            role="alert"
            className="mt-3.5 rounded-xl bg-ember-50 px-3 py-2 text-[12.5px] text-ember-700 dark:bg-ember-500/10 dark:text-ember-300"
          >
            {loi}
          </p>
        )}

        <button
          type="submit"
          disabled={dangGui}
          className="mt-4 w-full rounded-xl bg-ask-600 px-3 py-2.5 text-[13.5px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-60"
        >
          {dangGui ? 'Đang lưu…' : 'Đặt mật khẩu và vào làm việc'}
        </button>
      </form>
    </div>
  )
}

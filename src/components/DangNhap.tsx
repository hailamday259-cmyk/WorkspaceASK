import { useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { loiLinkMoi } from '../lib/linkMoi'

export function DangNhap() {
  // loiPhien là lỗi của chính phiên đăng nhập, không phải của lần bấm này:
  // "chưa có trong bảng nguoi", hay "thiết bị đã bị thu hồi". Trước đây màn
  // này chỉ hiện lỗi cục bộ của mình, nên người bị thu hồi máy bị đá ra mà
  // không biết vì sao — tưởng app hỏng.
  const { dangNhap, loi: loiPhien } = useAuth()
  // Link mời hỏng thì mẩu băm mang lỗi chứ không mang mã. Hiện ra ở đây,
  // chỗ người ta đang đứng, thay vì để màn đăng nhập trống trơn.
  const loiLink = loiLinkMoi()
  const [email, setEmail] = useState('')
  const [matKhau, setMatKhau] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [dangGui, setDangGui] = useState(false)

  async function gui(e: FormEvent) {
    e.preventDefault()
    setDangGui(true)
    setLoi(null)
    const kq = await dangNhap(email.trim(), matKhau)
    if (kq.loi) setLoi(dichLoi(kq.loi))
    setDangGui(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-ask-600 text-sm font-bold text-white">
            A
          </div>
          <span className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            ASK <span className="text-gold-600">Group</span>
          </span>
        </div>

        <form
          onSubmit={gui}
          className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <h1 className="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">
            Đăng nhập
          </h1>
          <p className="mt-1 text-[13px] text-zinc-500">
            Dùng email công ty đã được quản trị thêm vào hệ thống.
          </p>

          <label className="mt-5 block text-[12.5px] font-medium text-zinc-600 dark:text-zinc-300">
            Email
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13.5px] text-zinc-900 outline-none transition focus:border-ask-600 focus:ring-2 focus:ring-ask-600/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </label>

          <label className="mt-3.5 block text-[12.5px] font-medium text-zinc-600 dark:text-zinc-300">
            Mật khẩu
            <input
              type="password"
              required
              autoComplete="current-password"
              value={matKhau}
              onChange={(e) => setMatKhau(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13.5px] text-zinc-900 outline-none transition focus:border-ask-600 focus:ring-2 focus:ring-ask-600/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </label>

          {(loi ?? loiPhien ?? loiLink) && (
            <p
              role="alert"
              className="mt-3.5 rounded-xl bg-ember-50 px-3 py-2 text-[12.5px] text-ember-700 dark:bg-ember-500/10 dark:text-ember-300"
            >
              {loi ?? loiPhien ?? loiLink}
            </p>
          )}

          <button
            type="submit"
            disabled={dangGui}
            className="mt-5 w-full rounded-xl bg-ask-600 py-2.5 text-[13.5px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
          >
            {dangGui ? 'Đang vào…' : 'Vào làm việc'}
          </button>
        </form>

        <p className="mt-4 text-center text-[12px] text-zinc-400">
          Quên mật khẩu thì nhắn quản trị đặt lại.
        </p>
      </div>
    </div>
  )
}

function dichLoi(s: string): string {
  if (/invalid login credentials/i.test(s)) return 'Sai email hoặc mật khẩu.'
  if (/email not confirmed/i.test(s)) return 'Email chưa xác nhận. Kiểm tra hộp thư.'
  if (/failed to fetch|network/i.test(s)) return 'Không nối được máy chủ. Kiểm tra mạng.'
  return s
}

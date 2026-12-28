import { useState } from 'react'
import { AuthProvider, useAuth } from './lib/auth'
import { DatMatKhau } from './components/DatMatKhau'
import { loaiLinkMoi } from './lib/linkMoi'
import { DangNhap } from './components/DangNhap'
import { DangTai, Loi } from './components/TrangThai'
import SeodoWorkflowApp from './components/generated/SeodoWorkflowApp'

function Cong() {
  const { demo, dangTai, session, toi, loi, dangXuat } = useAuth()
  // Đọc MỘT LẦN lúc dựng, vì xongLinkMoi() xoá giá trị đi; đọc lại mỗi lần
  // vẽ thì màn đặt mật khẩu biến mất giữa chừng.
  const [queLinkMoi] = useState(loaiLinkMoi)
  const [daDatMk, setDaDatMk] = useState(false)

  // Chưa cấu hình Supabase: vào thẳng, dùng dữ liệu mẫu.
  if (demo) return <SeodoWorkflowApp />

  if (dangTai) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <DangTai text="Đang mở phiên làm việc…" />
      </div>
    )
  }

  if (!session) return <DangNhap />

  // Vừa bấm link mời hoặc link đặt lại mật khẩu: chắn ở đây cho tới khi đặt
  // xong. Họ đã có phiên nhưng chưa có mật khẩu — thả vào thẳng thì lần sau
  // không đăng nhập lại được. Chắn TRƯỚC cả nhánh "chưa có hồ sơ" bên dưới:
  // trigger tạo hồ sơ chạy khi tài khoản sinh ra, nhưng nếu vì lý do nào đó
  // chưa có, bắt họ đặt mật khẩu vẫn đúng hơn là đá ra màn lỗi.
  if (queLinkMoi && !daDatMk) return <DatMatKhau xong={() => setDaDatMk(true)} />

  // Đăng nhập được nhưng chưa có hồ sơ trong bảng nguoi.
  if (loi || !toi) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
        <div className="w-full max-w-md">
          <Loi loi={loi ?? 'Không lấy được hồ sơ người dùng.'} />
          <button
            onClick={dangXuat}
            className="mt-3 rounded-xl border border-zinc-200 px-3 py-1.5 text-[13px] text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Đăng xuất
          </button>
        </div>
      </div>
    )
  }

  return <SeodoWorkflowApp />
}

export default function App() {
  return (
    <AuthProvider>
      <Cong />
    </AuthProvider>
  )
}

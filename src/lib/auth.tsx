import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { coSupabase, supabase } from './supabase'
import type { Nguoi, VaiTro } from './database.types'
import { khaiThietBi, mayBiThuHoi } from './queries'
import { moTaMay } from './thietBi'

interface AuthState {
  /** true khi chưa cấu hình Supabase — app chạy bằng dữ liệu mẫu. */
  demo: boolean
  dangTai: boolean
  session: Session | null
  toi: Nguoi | null
  loi: string | null
  dangNhap: (email: string, matKhau: string) => Promise<{ loi: string | null }>
  dangXuat: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

/** Người giả lập khi chạy chế độ demo, để giao diện có gì đó mà hiện. */
const NGUOI_DEMO: Nguoi = {
  id: '00000000-0000-0000-0000-000000000000',
  email: 'demo@askgroup.vn',
  ho_ten: 'Người dùng thử',
  vai_tro: 'quan_tri',
  phong_ban_ma: 'dieu_phoi',
  quy_gio_ngay: 6,
  dang_lam_viec: true,
  tao_luc: new Date().toISOString(),
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [toi, setToi] = useState<Nguoi | null>(coSupabase ? null : NGUOI_DEMO)
  const [dangTai, setDangTai] = useState(coSupabase)
  const [loi, setLoi] = useState<string | null>(null)
  // Đã có hồ sơ hay chưa, đọc được trong effect mà không cần nó phụ thuộc vào
  // `toi` — phụ thuộc vào `toi` thì effect lại chạy vòng vòng.
  const toiRef = useRef<Nguoi | null>(null)
  toiRef.current = toi

  useEffect(() => {
    if (!coSupabase || !supabase) return
    let huy = false

    supabase.auth.getSession().then(({ data }) => {
      if (!huy) setSession(data.session)
      if (!data.session && !huy) setDangTai(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s)
      if (!s) {
        setToi(null)
        setDangTai(false)
      }
    })
    return () => {
      huy = true
      sub.subscription.unsubscribe()
    }
  }, [])

  // Lấy hồ sơ trong bảng nguoi theo id của phiên đăng nhập.
  //
  // PHỤ THUỘC VÀO ID NGƯỜI DÙNG, KHÔNG PHẢI CẢ OBJECT session. Supabase phát
  // ra một object phiên MỚI mỗi lần làm mới token — và nó làm mới ngay khi tab
  // sáng lại. Bản đầu để [session], nên mỗi lần quay lại tab là effect chạy
  // lại, setDangTai(true), App.tsx gặp dangTai thì trả về màn "Đang mở phiên
  // làm việc…" và THÁO TOÀN BỘ cây giao diện: hộp thoại đang mở biến mất, chữ
  // đang gõ dở mất sạch. Cùng một người thì không cần tải lại hồ sơ.
  const nguoiId = session?.user.id ?? null
  useEffect(() => {
    if (!coSupabase || !supabase || !nguoiId) return
    let huy = false
    // Chỉ che màn hình ở lần đầu. Đã có hồ sơ rồi mà vẫn bật cờ này thì mỗi
    // lần tải lại là cả app chớp một cái.
    if (!toiRef.current) setDangTai(true)
    supabase
      .from('nguoi')
      .select('*')
      .eq('id', nguoiId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (huy) return
        if (error) setLoi(error.message)
        else if (!data)
          setLoi(
            'Tài khoản đăng nhập được nhưng chưa có trong bảng nguoi. ' +
              'Quản trị cần thêm bạn vào danh sách người dùng.',
          )
        else {
          setToi(data as Nguoi)
          setLoi(null)
        }
        setDangTai(false)
      })
    return () => {
      huy = true
    }
  }, [nguoiId])

  // Khai thiết bị này, rồi canh xem nó có bị thu hồi không.
  //
  // Canh ĐỊNH KỲ chứ không chỉ lúc mở app: thu hồi một máy đang mở sẵn mà
  // phải chờ người ta tự tải lại trang thì thu hồi gần như vô nghĩa.
  //
  // Và nói thẳng giới hạn: chỗ này đăng xuất trình duyệt đó khỏi app, nó
  // KHÔNG huỷ refresh token của Supabase. Muốn cắt sạch thì quản trị phải
  // đăng xuất tài khoản đó trong bảng điều khiển Supabase.
  useEffect(() => {
    if (!coSupabase || !nguoiId) return
    let huy = false
    const mo = moTaMay()
    const roiDi = async () => {
      if (huy) return
      await supabase?.auth.signOut()
      setLoi('Thiết bị này đã bị thu hồi. Liên hệ quản trị nếu bạn cho là nhầm.')
    }
    void khaiThietBi(nguoiId, mo).then((biThuHoi) => { if (biThuHoi) void roiDi() })
    const hen = setInterval(() => {
      void mayBiThuHoi(nguoiId, mo.ma_thiet_bi).then((b) => { if (b) void roiDi() })
    }, 60_000)
    return () => { huy = true; clearInterval(hen) }
  }, [nguoiId])

  const value: AuthState = {
    demo: !coSupabase,
    dangTai,
    session,
    toi,
    loi,
    async dangNhap(email, matKhau) {
      if (!supabase) return { loi: 'Chưa cấu hình Supabase.' }
      setLoi(null)
      const { error } = await supabase.auth.signInWithPassword({ email, password: matKhau })
      return { loi: error ? error.message : null }
    },
    async dangXuat() {
      await supabase?.auth.signOut()
    },
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthState {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth phải nằm trong <AuthProvider>')
  return v
}

/** Các quyền suy ra từ vai trò — dùng để ẩn nút, KHÔNG phải để chặn.
 *  Chặn thật nằm ở Row Level Security trong Postgres. */
export function quyen(vai_tro: VaiTro | undefined) {
  return {
    laQuanTri: vai_tro === 'quan_tri',
    duyetDuoc: vai_tro === 'quan_tri' || vai_tro === 'quan_ly',
    ghiDuoc: vai_tro === 'quan_tri' || vai_tro === 'quan_ly' || vai_tro === 'nhan_vien',
    chiXem: vai_tro === 'chi_xem',
  }
}

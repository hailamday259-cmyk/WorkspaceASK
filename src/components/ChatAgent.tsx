/**
 * Chat với agent, nối dữ liệu thật.
 *
 * Luồng một lượt: gõ câu → hiểu → dựng việc và chạy thử lịch → NGƯỜI XÁC
 * NHẬN → ghi việc và gửi đề xuất → quản lý duyệt thì lịch mới đổi.
 *
 * Hai chốt chặn, cố ý: agent không tự ghi khi chưa ai gật, và việc có ghi rồi
 * thì lịch vẫn phải qua người duyệt.
 */

import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { quyen, useAuth } from '../lib/auth'
import {
  chayYDinh, ganVaoLich, hieuCau,
  type GiaoAiCanChay, type KetQuaChay,
} from '../lib/agent/chay'
import * as Q from '../lib/queries'
import type { KetQuaChayViec } from '../lib/queries'
import { NHAN_CANH_BAO } from '../lib/lapLich'
import { nhanNgay } from '../lib/ngay'
import { Icon } from './generated/seodoUi'
import { docTep, ghepCau, khoiTep, type TepDinhKem } from '../lib/tepDinhKem'
import { docExcel } from '../lib/docExcel'
import { ghepChuan } from '../lib/ghepChuan'
import { cauNoiSkill, chuanChoViec, skillMacDinh } from '../lib/agent/skillMacDinh'
import { loiDocDuoc } from '../lib/loiHam'
import { ghiNhanHong, ghiNhanNoi } from '../lib/trangThaiAgent'
import { ChonModel } from './ChonModel'
import { TienTrinhChat, type BuocChat } from './TienTrinhChat'
import { useChuan } from '../hooks/useDuLieu'
import { cauChuaMo, docLink, laNhiPhan, NHAN_LOAI, timLinkTrongCau, type LinkDrive } from '../lib/driveLink'
import { coSupabase, db } from '../lib/supabase'
import { thamSoHash } from '../lib/diaChi'
import { coSo, docHeader } from '../lib/hanMuc'
import { thanLoiHam, viCoHam } from '../lib/agent/viCo'
import { maDuAn } from '../lib/noiAI'
import { NHAN_BEN, TienTrinhChay } from './TienTrinhChay'

type Luot =
  | { ai: 'nguoi'; chu: string }
  | {
      ai: 'agent'
      chu: string
      kq?: KetQuaChay
      xong?: string
      loi?: boolean
      /** Kết quả model chạy, kèm tiến trình từng bước. */
      chay?: Record<string, KetQuaChayViec>
      /** Việc nào đang chạy, để khoá nút và hiện dòng đang chạy. */
      dangChayViec?: string | null
      /** Lỗi khi chạy từng việc, hiện tại chỗ việc đó chứ không nhảy xuống cuối. */
      loiChay?: Record<string, string>
      /**
       * Skill đang áp dụng cho lượt này, ghi lại NGAY LÚC GỬI. Không đọc lại
       * ô chọn lúc bấm duyệt: người ta có thể đã đổi skill cho câu tiếp theo,
       * mà việc tạo ra phải mang đúng skill của câu đã hỏi.
       */
      chuanDung?: string[]
      buoc?: BuocChat[]
    }

const GOI_Y = [
  'viết 3 bài cho dự án A trước thứ 6',
  'audit technical cho dự án B, 8 giờ',
  'cho AI chạy việc audit technical trên vi-du.com',
  'xếp lại lịch tuần này',
  'tôi xin nghỉ thứ 5',
]

export function ChatAgentView(
  { nhung = false, goiY = [], phongMa, agentMa, duAnId }: {
    nhung?: boolean; goiY?: string[]
    /** Phòng ban sở hữu hội thoại: quyết định AI ĐỌC ĐƯỢC nó. */
    phongMa?: string
    /** Phòng làm việc (agent) của chip đang chọn: mỗi chip một mạch hội
     *  thoại riêng, và kho skill thu lại còn chuẩn của agent ấy. */
    agentMa?: string
    duAnId?: string | null
  } = {},
) {
  const { toi } = useAuth()
  const { chiXem, duyetDuoc } = quyen(toi?.vai_tro)
  const [luot, setLuot] = useState<Luot[]>([])
  const [nhap, setNhap] = useState('')
  // Skill người dùng chọn cho lượt này. Model sẽ làm theo tiêu chí trong đó.
  const [chonChuan, setChonChuan] = useState<string[]>([])
  const [hienChuan, setHienChuan] = useState(false)
  // Model người dùng ép cho lượt chat. Rỗng = để hàm agent dùng mặc định của nó.
  const [epMoHinh, setEpMoHinh] = useState('')
  // Bên của model đang ép, đi liền với epMoHinh. Giữ riêng chứ không đoán
  // theo tên model: tên model đổi liên tục, đoán sai là gửi nhầm nhà.
  const [epNha, setEpNha] = useState('')
  const rChuanTatCa = useChuan()
  // Phòng NHẬN việc, do người dùng cố ý chọn. Rỗng = để CSDL tự nhận diện
  // (tra qua skill, không ra thì lấy phòng người tạo — migration 0022).
  //
  // Chỉ quản lý trở lên mới thấy ô này. Nhưng ẩn nó đi KHÔNG phải là chặn:
  // luật thật nằm ở RLS trong Postgres, vì ai mở DevTools cũng gọi thẳng
  // PostgREST được. Ở đây chỉ là đỡ rối mắt cho người không có quyền.
  const [phongNhan, setPhongNhan] = useState('')
  const [dsPhong, setDsPhong] = useState<Q.PhongBan[]>([])
  // Trưởng phòng cho lệnh @. Ai cũng gõ @ được, kể cả nhân viên: biết ai phụ
  // trách phòng nào là thông tin chung, không phải quyền.
  const [dsTruong, setDsTruong] = useState<Q.TruongPhong[]>([])
  const [hienAt, setHienAt] = useState(false)
  useEffect(() => {
    let con = true
    Q.layTruongPhong()
      .then((ds) => { if (con) setDsTruong(ds) })
      .catch(() => { if (con) setDsTruong([]) })
    return () => { con = false }
  }, [])

  /**
   * Chọn một trưởng phòng từ bảng @.
   *
   * Chèn tên vào câu VÀ đặt luôn phòng nhận. Gọi tên trưởng phòng SEO thì ý
   * là giao cho phòng SEO — bắt người dùng nói lại điều đó lần nữa ở ô chọn
   * phòng là thừa. Nhưng chỉ đặt khi họ có quyền giao liên phòng, vì nhân
   * viên gửi phòng khác lên thì RLS chặn, mà chặn ở bước ghi thì người dùng
   * đã gõ xong cả câu rồi mới biết.
   */
  function chonTruong(t: Q.TruongPhong) {
    setNhap((v) => {
      const c = v.replace(/@[^\s@]*$/, '')
      return `${c}@${t.ho_ten} `
    })
    if (duyetDuoc) setPhongNhan(t.phong_ma)
    setHienAt(false)
  }
  useEffect(() => {
    if (!duyetDuoc) { setDsPhong([]); return }
    let con = true
    Q.layPhongBan()
      .then((ds) => { if (con) setDsPhong(ds.filter((b) => b.dang_dung)) })
      .catch(() => { if (con) setDsPhong([]) })
    return () => { con = false }
  }, [duyetDuoc])

  // Tên phòng ban, chỉ để câu nhắc gọi đúng tên thay vì đọc ra mã.
  const [tenPhong, setTenPhong] = useState<string | null>(null)
  useEffect(() => {
    if (!phongMa) { setTenPhong(null); return }
    let con = true
    Q.layPhongBan()
      .then((ds) => { if (con) setTenPhong(ds.find((b) => b.ma === phongMa)?.ten ?? null) })
      .catch(() => { if (con) setTenPhong(null) })
    return () => { con = false }
  }, [phongMa])

  // Hội thoại cũ của phòng, đọc lại khi mở tab.
  const [dangDocCu, setDangDocCu] = useState(false)
  useEffect(() => {
    if (!phongMa || !coSupabase) return
    let con = true
    setDangDocCu(true)
    ;(async () => {
      try {
        const pid = await Q.layPhienPhong(phongMa, duAnId ?? null, agentMa ?? null)
        if (!con || !pid) return
        phienRef.current = pid
        const ds = await Q.layTinNhanPhien(pid)
        if (!con) return
        // Dựng lại dưới dạng chữ thôi. KHÔNG dựng lại nút "duyệt và tạo
        // việc" của lượt cũ: bấm lại là tạo việc lần hai, mà người đọc
        // không có cách nào biết lượt đó đã duyệt hay chưa.
        setLuot(ds.map((t) => t.vai === 'user'
          ? { ai: 'nguoi' as const, chu: t.noi_dung?.chu ?? '' }
          : { ai: 'agent' as const, chu: t.noi_dung?.chu ?? '' }))
      } catch { /* đọc hỏng thì bắt đầu hội thoại mới, không chặn người ta gõ */ }
      finally { if (con) setDangDocCu(false) }
    })()
    return () => { con = false }
  }, [phongMa, agentMa, duAnId])

  // Chuẩn của riêng phòng này. Không chỉ cho gọn: chat trong phòng SEO mà
  // thấy cả chuẩn của phòng khác thì model có thể vớ nhầm chuẩn, và câu trả
  // lời sai chứ không phải chỉ dài.
  const [maPhong, setMaPhong] = useState<Set<string> | null>(null)
  useEffect(() => {
    if (!agentMa) { setMaPhong(null); return }
    let con = true
    Q.chuanTheoAgent(agentMa)
      .then((ds) => { if (con) setMaPhong(new Set(ds)) })
      // Đọc hỏng thì KHÔNG mở lại cả kho: thà không gợi ý skill nào còn hơn
      // gợi ý nhầm chuẩn của phòng khác.
      .catch(() => { if (con) setMaPhong(new Set()) })
    return () => { con = false }
  }, [agentMa])

  const rChuan = useMemo(() => (
    !agentMa
      ? rChuanTatCa
      : {
          ...rChuanTatCa,
          dangTai: rChuanTatCa.dangTai || maPhong === null,
          duLieu: (rChuanTatCa.duLieu ?? []).filter((c) => maPhong?.has(c.ma)),
        }
  ), [rChuanTatCa, agentMa, maPhong])
  const [dangChay, setDangChay] = useState(false)
  // Tiến trình của lượt đang chạy. Mỗi bước là việc THẬT app vừa làm, không
  // phải hoạt ảnh cho đỡ sốt ruột.
  const [buoc, setBuoc] = useState<BuocChat[]>([])
  // Phiên chat đang ghi. Mở ở lượt đầu, dùng lại cho các lượt sau.
  const phienRef = useRef<string | null>(null)
  const [dangGhi, setDangGhi] = useState<number | null>(null)
  const [tep, setTep] = useState<TepDinhKem[]>([])
  const [loiTep, setLoiTep] = useState<string[]>([])
  const oTep = useRef<HTMLInputElement>(null)
  const cuoi = useRef<HTMLDivElement>(null)
  const [hienDrive, setHienDrive] = useState(false)
  // Kho tệp của phòng, để đính kèm thẳng thay vì tải lên lại.
  const [hienKho, setHienKho] = useState(false)
  const [kho, setKho] = useState<Q.Tep[] | null>(null)
  const [loiKho, setLoiKho] = useState<string | null>(null)
  const [linkDrive, setLinkDrive] = useState('')
  const [dangTaiDrive, setDangTaiDrive] = useState(false)

  /**
   * Đọc tệp ngay trên trình duyệt rồi ghép vào câu hỏi dưới dạng chữ.
   *
   * Dịch vụ chat trên Railway không có đường nhận tệp — chỉ /api/chat và
   * /api/lessons, cả hai nhận JSON. Đọc ở đây thì chạy với mọi bên, vì rốt
   * cuộc chỉ là chữ trong câu hỏi.
   */
  /**
   * Mở kho tệp của phòng. RLS đã lọc theo phòng rồi, nên KHÔNG lọc lại ở
   * đây: lọc hai lần thì màn của quản trị (thấy mọi phòng) sẽ trống trơn.
   * Chỉ thu theo dự án, vì chat này đang ở trong một dự án cụ thể.
   */
  async function moKho() {
    setHienKho((v) => !v)
    if (kho !== null) return
    try {
      const ds = await Q.layTep()
      setKho(ds.filter((t) => !duAnId || t.du_an_id === duAnId || t.du_an_id === null))
      setLoiKho(null)
    } catch (e) {
      setKho([])
      setLoiKho(loiDocDuoc(e, 'đọc kho tệp của phòng'))
    }
  }

  /**
   * Đính một tệp sẵn trong kho. Dùng chữ đã rút lúc tải lên, không tải lại
   * tệp gốc: nội dung đã nằm sẵn trong CSDL, tải lại là tốn công vô ích.
   */
  function dinhTuKho(t: Q.Tep) {
    if (!t.doc_duoc || !t.chu) {
      setLoiTep([`${t.ten}: kho có tệp này nhưng chưa rút được chữ `
        + `(PDF, Word, ảnh). Agent sẽ không đọc được nội dung.`])
      return
    }
    const moi: TepDinhKem = { ten: t.ten, chu: t.chu, soChuGoc: t.chu.length }
    setTep((cu) => [...cu.filter((x) => x.ten !== moi.ten), moi])
    setLoiTep([])
  }

  async function themTep(ds: FileList | null) {
    if (!ds || ds.length === 0) return
    const loi: string[] = []
    const moi: TepDinhKem[] = []
    for (const f of Array.from(ds)) {
      try {
        moi.push(await docTep(f, Q.rutChuTep))
      } catch (e) {
        loi.push(`${f.name}: không đọc được (${e instanceof Error ? e.message : 'lỗi lạ'})`)
      }
    }
    // Trùng tên thì thay bản cũ, đừng gửi hai lần cùng một tệp.
    setTep((cu) => [...cu.filter((t) => !moi.some((m) => m.ten === t.ten)), ...moi])
    setLoiTep(loi)
    if (oTep.current) oTep.current.value = ''
  }

  /**
   * Đọc một tài liệu Google Drive đã mở quyền xem, đưa vào như một tệp đính kèm.
   *
   * Vì sao chỉ nhận LINK chứ không nối tài khoản Google: nối tài khoản là
   * OAuth — phải dựng project trên Google Cloud, khai màn xin quyền, giữ và
   * làm mới refresh token cho từng người. Làm nửa vời thì chỗ giữ token thành
   * chỗ rò: ai đọc được bảng đó là đọc được Drive của cả công ty. Dán link thì
   * không giữ gì của ai, và đủ cho tài liệu đã chia sẻ trong nhóm.
   *
   * KHÔNG gọi thẳng Google từ đây: Google không mở CORS cho địa chỉ export,
   * trình duyệt gọi là bị chặn. Hàm doc-drive trên Supabase gọi hộ, và nó rào
   * tên miền ở từng chặng chuyển hướng.
   */
  /**
   * Đọc MỘT link Drive đã phân tích xong. Dùng chung cho nút "+ Google Drive"
   * và cho link người dùng dán thẳng vào câu.
   *
   * Trả về tệp đọc được, hoặc câu lỗi. KHÔNG tự setTep: người gọi phải cầm
   * được nội dung ngay trong lượt này. setTep là hàng đợi của React, giá trị
   * mới KHÔNG có ngay — nếu hàm này tự set rồi gui() đọc biến tep, gui() sẽ
   * lấy phải bản cũ và gửi lên model một câu rỗng ruột.
   */
  async function docMotLink(
    kq: LinkDrive,
  ): Promise<{ loi: string } | { tep: TepDinhKem }> {
    try {
      const ten = `${NHAN_LOAI[kq.loai]} ${kq.id.slice(0, 8)}.${kq.duoi}`
      const nhiPhan = laNhiPhan(kq.loai)
      const { data, error } = await db().functions.invoke('doc-drive', {
        // Gửi cả mã tệp và loại: nếu máy chủ đã có tài khoản robot thì nó
        // tự dựng địa chỉ API và đọc được cả tài liệu nội bộ. Không có robot
        // thì nó dùng dia_chi như cũ.
        body: { dia_chi: kq.diaChiTai, ten, nhi_phan: nhiPhan, ma_tep: kq.id, loai: kq.loai },
      })
      if (error) throw error
      const d = data as {
        chu?: string; nhi_phan?: string; loi?: string; dai?: number
        ten_tab?: string[]; qua_robot?: boolean
      }
      // Google trả trang đăng nhập thay vì tài liệu — hàm bên kia bắt được.
      // Nói thẳng, đừng để AI tóm tắt trang đăng nhập rồi nghe như đã đọc.
      if (d.loi === 'chua_mo_quyen') return { loi: cauChuaMo(kq.loai) }
      if (d.loi) return { loi: d.loi }

      // Trang tính về dạng sổ .xlsx: bóc ra chữ bằng đúng bộ đọc dùng cho
      // tệp người dùng tự đính kèm, nên nó cũng mang dấu "### SHEET:" và đi
      // qua đúng bộ chọn sheet theo câu hỏi.
      // Robot đọc được thì nó trả về CHỮ sẵn, không cần đường nhị phân nữa.
      if (d.qua_robot && d.chu) {
        return { tep: { ten, chu: d.chu, soChuGoc: d.dai ?? d.chu.length } }
      }

      if (nhiPhan) {
        if (!d.nhi_phan) return { loi: 'Tải được sổ nhưng không có nội dung.' }
        const nhi = Uint8Array.from(atob(d.nhi_phan), (c) => c.charCodeAt(0))
        let ex
        try {
          ex = docExcel(nhi.buffer as ArrayBuffer)
        } catch {
          // Thứ tải về không phải sổ Excel. Hay gặp nhất: Google trả trang
          // HTML vì chưa mở quyền, mà content-type lại không nói rõ.
          return { loi: cauChuaMo(kq.loai) }
        }
        if (!ex.chu.trim()) return { loi: 'Sổ tải về không có ô nào có chữ.' }
        return { tep: { ten, chu: ex.chu, soChuGoc: ex.chu.length } }
      }

      const chu = d.chu ?? ''
      if (!chu.trim()) return { loi: 'Tài liệu tải về rỗng.' }
      return { tep: { ten, chu, soChuGoc: d.dai ?? chu.length } }
    } catch (e) {
      // Hàm bên kia có thể đã viết sẵn câu lỗi tiếng Việt trong thân phản
      // hồi; supabase-js nuốt mất nó khi mã không phải 2xx. Mở ra trước đã.
      const san = await thanLoiHam(e)
      if (san) return { loi: san }
      // "Failed to send a request to the Edge Function" nghĩa là trình duyệt
      // KHÔNG với tới hàm — câu hỏi chưa đi tới Google lần nào. Trước đây câu
      // báo lỗi để nguyên tiếng Anh rồi nối thêm một lời đoán, nên người đọc
      // dễ tưởng là vướng quyền Google và đi làm OAuth, trong khi bệnh thật
      // chỉ là hàm chưa deploy.
      return { loi: viCoHam(e, 'doc-drive',
        maDuAn(import.meta.env.VITE_SUPABASE_URL as string | undefined)) }
    }
  }

  async function themDrive() {
    const kq = docLink(linkDrive)
    if ('loi' in kq) { setLoiTep([kq.loi]); return }
    if (kq.loai === 'thu_muc') {
      setLoiTep(['Đây là link THƯ MỤC, không phải một tài liệu. Mở thư mục, '
        + 'vào từng tệp rồi chép link của tệp đó.'])
      return
    }
    if (!coSupabase) { setLoiTep(['Chưa nối Supabase nên chưa đọc được Drive.']); return }
    setDangTaiDrive(true)
    setLoiTep([])
    try {
      const kt = await docMotLink(kq)
      if ('loi' in kt) { setLoiTep([kt.loi]); return }
      setTep((cu) => [...cu.filter((t) => t.ten !== kt.tep.ten), kt.tep])
      setLinkDrive('')
      setHienDrive(false)
    } finally {
      setDangTaiDrive(false)
    }
  }

  useEffect(() => {
    cuoi.current?.scrollIntoView({ behavior: 'smooth' })
  }, [luot, dangChay])

  // Ô chat ở Trang chủ chuyển câu sang đây bằng #/chat?hoi=... rồi gửi luôn.
  // Trước đây ô đó chỉ xoá chữ đi chứ không gọi ai, nên gõ xong không thấy gì.
  const daGuiSan = useRef(false)
  useEffect(() => {
    if (daGuiSan.current || !toi) return
    const hoi = thamSoHash('hoi')
    if (!hoi) return
    daGuiSan.current = true
    // Xoá khỏi địa chỉ, không thì F5 là gửi lại lần nữa.
    window.history.replaceState(null, '', '#/chat')
    void gui(hoi)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toi])

  async function gui(cauVao?: string) {
    const cau = (cauVao ?? nhap).trim()
    if (!cau || !toi || dangChay) return
    setNhap('')

    // Ghi bước ngay lúc làm, chứ không dựng sẵn danh sách rồi tick dần:
    // dựng sẵn thì khi luồng rẽ nhánh (không có link Drive, không có skill)
    // màn hình hiện ra những bước chẳng bao giờ chạy.
    // Giữ danh sách trong một biến thường chứ KHÔNG đọc lại từ state: đọc
    // state trong updater rồi gọi setLuot ở đó thì React chạy updater hai
    // lần ở StrictMode, và lượt chat bị nhân đôi.
    const ds: BuocChat[] = []
    const dayBuoc = () => setBuoc(ds.map((b) => ({ ...b })))
    const moBuoc = (ten: string) => {
      ds.push({ ten, trangThai: 'dang', batDau: Date.now() })
      dayBuoc()
    }
    const dongBuoc = (trangThai: 'xong' | 'hong' | 'bo', ghiChu?: string) => {
      const b = ds[ds.length - 1]
      if (!b) return
      b.giay = b.batDau ? Math.round((Date.now() - b.batDau) / 1000) : undefined
      b.trangThai = trangThai
      b.ghiChu = ghiChu
      b.batDau = undefined
      dayBuoc()
    }
    ds.length = 0
    dayBuoc()

    // Link Drive dán thẳng trong câu: đọc hộ luôn, đừng bắt người ta bấm thêm
    // nút. Trước đây câu có link đi thẳng lên model, model đáp "tôi không đọc
    // được link" — đúng với model, nhưng người dùng đọc thì tưởng app hỏng.
    const link = timLinkTrongCau(cau)
    const themTuLink: TepDinhKem[] = []
    if (link.length && coSupabase) {
      setDangTaiDrive(true)
      const loi: string[] = []
      try {
        for (const l of link) {
          moBuoc(`Đọc ${NHAN_LOAI[l.loai]} từ link`)
          const kt = await docMotLink(l)
          if ('loi' in kt) { loi.push(kt.loi); dongBuoc('hong', kt.loi) }
          else { themTuLink.push(kt.tep); dongBuoc('xong', `${kt.tep.chu.length} ký tự`) }
        }
      } finally { setDangTaiDrive(false) }
      // Đọc không nổi thì DỪNG, đừng gửi câu rỗng ruột lên model rồi để nó
      // đoán bừa về một tài liệu nó chưa từng thấy.
      if (loi.length) { setLoiTep(loi); return }
    }
    // Hiện trong khung chat là CÂU của người dùng kèm tên tệp, chứ không đổ
    // cả nội dung tệp ra màn hình — gửi đi mới là bản đầy đủ.
    // Gộp tệp đính kèm sẵn với tệp vừa đọc từ link trong câu. KHÔNG đọc biến
    // tep sau khi setTep — xem chú thích ở docMotLink.
    const moiTep = [...tep, ...themTuLink]

    // TỰ ÁP SKILL THEO TÁC VỤ khi người dùng chưa chọn tay. Không có skill
    // thì model làm theo hiểu biết chung, và việc tạo ra không có chuan_ma
    // nên nút "giao cho AI" bị khoá — cả lô việc nằm đó không giao được.
    const kho = (rChuan.duLieu ?? []).filter((c) => c.dang_dung).map((c) => c.ma)
    const tuChon = skillMacDinh(cau, moiTep.map((t) => t.ten), kho, chonChuan)
    const dungChuan = chonChuan.length ? chonChuan : tuChon.map((x) => x.ma)
    moBuoc('Chọn skill cho tác vụ')

    const tenTheoMa = (m: string) =>
      (rChuan.duLieu ?? []).find((c) => c.ma === m)?.ten ?? m
    const tenChuan = dungChuan.map(tenTheoMa)
    const nhan = [
      cau,
      tenChuan.length
        ? `\n\n🎯 ${chonChuan.length ? 'Theo skill' : 'Tự dùng skill'}: ${tenChuan.join(', ')}`
        : '',
      moiTep.length ? `\n\n📎 ${moiTep.map((t) => t.ten).join(', ')}` : '',
    ].join('')

    // Lấy nội dung skill ngay lúc gửi, không giữ sẵn: skill có thể vừa được
    // người khác sửa, và giữ cả kho trong bộ nhớ mỗi lượt chat là phí.
    let chuan: { ma: string; ten: string; noi_dung: string }[] = []
    if (!dungChuan.length) {
      dongBuoc('bo', 'không skill nào khớp — model làm theo hiểu biết chung')
    }
    if (dungChuan.length) {
      dongBuoc('xong', tenChuan.join(', '))
      moBuoc('Nạp tiêu chí từ kho skill')
      try {
        chuan = await Q.layNoiDungChuan(dungChuan)
      } catch (e) {
        dongBuoc('hong', 'không đọc được')
        // Không đọc được skill thì DỪNG. Chạy tiếp mà bỏ tiêu chí là đưa ra
        // kết quả sai chuẩn, mà người dùng lại tin là đúng chuẩn.
        setLoiTep([`Không đọc được skill đã chọn: ${
          e instanceof Error ? e.message : 'lỗi không rõ'}. Chưa gửi câu nào.`])
        return
      }
      dongBuoc('xong',
        `${chuan.length} skill, ${chuan.reduce((n, c) => n + c.noi_dung.length, 0)} ký tự`)
      const thieu = dungChuan.filter((m) => !chuan.some((c) => c.ma === m))
      if (thieu.length) {
        // Skill tự chọn mà hụt thì bỏ qua và chạy tiếp — lỗi của app, không
        // nên chặn câu của người dùng. Skill họ chọn tay mà hụt thì phải
        // dừng: họ đang trông vào đúng tiêu chí đó.
        if (chonChuan.length) {
          setLoiTep([`Skill ${thieu.join(', ')} không còn trong kho hoặc đã tắt. `
            + 'Bỏ chọn rồi gửi lại.'])
          return
        }
        chuan = chuan.filter((c) => !thieu.includes(c.ma))
      }
    }

    const cauDayDu = ghepChuan(chuan, ghepCau(moiTep, cau))
    // Sổ Excel nhiều sheet có thể không gửi hết được. NÓI RA ngay trong khung
    // chat: model đã được báo, nhưng người dùng thì chưa, mà họ mới là người
    // biết sheet nào quan trọng.
    const boSheet = khoiTep(moiTep, undefined, cau).boSheet
    setTep([]); setLoiTep([])
    setLuot((x) => [...x, { ai: 'nguoi', chu: nhan }])
    if (tuChon.length) {
      setLuot((x) => [...x, { ai: 'agent', chu: cauNoiSkill(tuChon, tenTheoMa) }])
    }
    if (boSheet.length) {
      setLoiTep([`Sổ quá dài nên chưa gửi được ${boSheet.length} sheet: `
        + `${boSheet.join(', ')}. Nếu cần sheet nào, nói rõ tên nó rồi gửi lại tệp.`])
    }
    setDangChay(true)

    // Ghi lượt của NGƯỜI vào CSDL. Trước đây cả đoạn chat chỉ sống trong bộ
    // nhớ trình duyệt: F5 là mất, và nhật ký không hiện nổi người ta đã hỏi
    // gì hay gửi tệp nào.
    //
    // Bọc try/catch rộng: hỏng chuyện ghi nhật ký thì bỏ qua, KHÔNG được
    // làm hỏng lượt chat của người ta.
    const tepDaGui: Q.TepDaGui[] = [
      ...tep.map((t) => ({ ten: t.ten, dai: t.chu.length, nguon: 'dinh_kem' as const })),
      ...themTuLink.map((t) => ({ ten: t.ten, dai: t.chu.length, nguon: 'drive' as const })),
    ]
    try {
      if (!phienRef.current && coSupabase) {
        phienRef.current = await Q.moPhien(toi.id, cau,
          phongMa
            ? { phong_ban_ma: phongMa, du_an_id: duAnId ?? null, agent_ma: agentMa ?? null }
            : undefined)
      }
      if (phienRef.current) {
        await Q.ghiTinNhan(phienRef.current, 'user', {
          chu: cau,
          tep: tepDaGui.length ? tepDaGui : undefined,
          skill: tenChuan.length ? tenChuan : undefined,
        })
      }
    } catch { /* mất một dòng nhật ký thì thôi */ }

    try {
      moBuoc(epMoHinh ? `Hỏi model ${epMoHinh}` : 'Hỏi model hiểu câu')
      const hieu = await hieuCau(cauDayDu, moiTep.length > 0, epMoHinh, epNha)
      dongBuoc(
        hieu.toiModel ? 'xong' : 'hong',
        hieu.toiModel
          ? [hieu.moHinh, `${hieu.yDinh.length} ý định`].filter(Boolean).join(' · ')
          : (hieu.canhBao ?? 'không tới được model — đọc bằng bộ luật'),
      )
      // Ghi lại hạn mức đọc được từ chính lần gọi này. OpenAI không có đường
      // nào hỏi "còn bao nhiêu" mà không tốn thêm một lần gọi, nên đây là chỗ
      // duy nhất lấy được miễn phí. Ghi lặng lẽ: hỏng thì thôi, đừng làm hỏng
      // lượt chat của người ta.
      if (hieu.hanMuc && toi) {
        const hm = docHeader((t) => hieu.hanMuc?.[t] ?? null)
        if (coSo(hm)) {
          void Q.ghiHanMuc({
            nha: hieu.ben ?? 'openai', mo_hinh: hieu.moHinh ?? null,
            con_luot: hm.conLuot, tong_luot: hm.tongLuot, hoi_luot_giay: hm.hoiLuotGiay,
            con_token: hm.conToken, tong_token: hm.tongToken, hoi_token_giay: hm.hoiTokenGiay,
            ton_vao: null, ton_ra: null, nguoi_id: toi.id,
          })
        }
      }
      moBuoc('Khớp dự án, người, định mức giờ rồi xếp lịch')
      const kq = await chayYDinh(hieu, toi.id)
      dongBuoc('xong', [
        kq.viecMoi.length ? `${kq.viecMoi.length} việc` : '',
        kq.duAnMoi.length ? `${kq.duAnMoi.length} dự án mới` : '',
        kq.hoiLai.length ? `${kq.hoiLai.length} câu hỏi lại` : '',
      ].filter(Boolean).join(' · ') || 'không có gì để xếp')
      // Mỗi lượt chat đã là một lần gọi thật, nên lấy luôn kết quả đó làm
      // trạng thái máy agent — khỏi gọi model thêm lần nữa chỉ để dò.
      if (kq.toiModel) ghiNhanNoi(kq.moHinh ?? null)
      else ghiNhanHong(kq.canhBao ?? 'Câu không tới được hàm agent.')
      // Giữ lại tiến trình trong chính lượt đó. Người duyệt lịch cần thấy
      // model nào đã trả lời và app đã làm gì với câu trả lời, chứ không chỉ
      // thấy kết quả cuối.
      setLuot((x) => [...x, {
        ai: 'agent', chu: kq.tomTat, kq, chuanDung: [...dungChuan],
        buoc: ds.map((y) => ({ ...y })),
      }])

      try {
        if (phienRef.current) {
          await Q.ghiTinNhan(phienRef.current, 'assistant', {
            chu: kq.tomTat,
            buoc: ds.map((y) => ({ ten: y.ten, trangThai: y.trangThai, ghiChu: y.ghiChu })),
          }, kq.moHinh ?? null)
          await Q.chamPhien(phienRef.current)
        }
      } catch { /* như trên */ }
    } catch (e) {
      dongBuoc('hong', e instanceof Error ? e.message : 'lỗi không rõ')
      setLuot((x) => [
        ...x,
        { ai: 'agent', chu: e instanceof Error ? e.message : 'Có lỗi xảy ra.', loi: true },
      ])
    } finally {
      setDangChay(false)
    }
  }

  /**
   * Giao một việc cho model chạy thật. Tốn token và mở mạng ra ngoài, nên chỉ
   * chạy khi người dùng bấm — câu chat không bao giờ tự kích hoạt.
   */
  async function giaoAI(i: number, g: GiaoAiCanChay) {
    if (!g.canChay || !g.tenMien) return
    setLuot((x) =>
      x.map((y, j) =>
        j === i && y.ai === 'agent' ? { ...y, dangChayViec: g.viecId } : y,
      ),
    )
    try {
      const kq = await Q.giaoChoAI(g.viecId, g.tenMien)
      setLuot((x) =>
        x.map((y, j) =>
          j === i && y.ai === 'agent'
            ? { ...y, dangChayViec: null, chay: { ...(y.chay ?? {}), [g.viecId]: kq } }
            : y,
        ),
      )
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Model chạy không thành công.'
      setLuot((x) =>
        x.map((y, j) =>
          j === i && y.ai === 'agent'
            ? { ...y, dangChayViec: null, loiChay: { ...(y.loiChay ?? {}), [g.viecId]: m } }
            : y,
        ),
      )
    }
  }

  async function xacNhan(i: number) {
    const l = luot[i]
    if (l.ai !== 'agent' || !l.kq || !toi) return
    setDangGhi(i)
    try {
      // Gắn mã skill vào việc: thiếu nó thì AI KHÔNG chạy được việc (không có
      // tiêu chí để làm theo), và Kaizen cũng không soi được kết quả — nó chỉ
      // quét ket_qua_model có chuan_ma. Chọn đúng MỘT skill mới gắn được; chọn
      // nhiều thì không đoán bừa skill nào là chính.
      const chuanMa = chuanChoViec(l.chuanDung ?? [])
      // phongNhan rỗng thì gửi null, đừng gửi chuỗi rỗng: trigger bên CSDL
      // chỉ nhường chỗ tự nhận diện khi cột đang null.
      const bao = await ganVaoLich(l.kq, toi.id, chuanMa, phongNhan || null)
      setLuot((x) => x.map((y, j) => (j === i ? { ...y, xong: bao } : y)))
    } catch (e) {
      setLuot((x) => [
        ...x,
        { ai: 'agent', chu: e instanceof Error ? e.message : 'Ghi không thành công.', loi: true },
      ])
    } finally {
      setDangGhi(null)
    }
  }

  return (
    // nhung = đặt trong Trang chủ: không chiếm hết chiều cao, và khung lời
    // thoại tự co theo nội dung thay vì cuộn riêng.
    <div className={nhung ? 'flex flex-col' : 'flex h-full flex-col'}>
      {phongMa && (
        <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          Mạch riêng của phòng làm việc này, <b>dùng chung cả phòng
          {' '}{tenPhong ?? phongMa}</b> — mọi người trong phòng đọc được.
          Cần hỏi riêng thì sang màn Chat.
          {dangDocCu && <span className="ml-1 opacity-70">Đang đọc lại hội thoại cũ…</span>}
        </p>
      )}
      <div className={nhung
        ? 'space-y-4 pb-4'
        : 'min-h-0 flex-1 space-y-4 overflow-y-auto pb-4'}>
        {luot.length === 0 && (
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="text-[15px] font-semibold">Nói việc cần làm, bằng tiếng Việt bình thường</h2>
            <p className="mt-1.5 text-[13px] text-zinc-600 dark:text-zinc-300">
              Agent hiểu câu, dựng việc, chạy thử lịch rồi đưa bạn xem. Không có gì
              được ghi khi bạn chưa bấm xác nhận, và lịch chỉ đổi sau khi quản lý duyệt.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {GOI_Y.map((g) => (
                <button
                  key={g}
                  onClick={() => void gui(g)}
                  className="rounded-full border border-zinc-200 px-3 py-1.5 text-[12.5px] text-zinc-600 transition hover:border-ask-400 hover:text-ask-700 dark:border-zinc-700 dark:text-zinc-300"
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        )}

        {luot.map((l, i) =>
          l.ai === 'nguoi' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-br-sm bg-ask-600 px-4 py-2.5 text-[13.5px] text-white">
                {l.chu}
              </div>
            </div>
          ) : (
            <TraLoi
              key={i}
              luot={l}
              dangGhi={dangGhi === i}
              xacNhan={() => void xacNhan(i)}
              giaoAI={(g) => void giaoAI(i, g)}
              chiXem={chiXem}
              tenPhongNhan={phongNhan ? dsPhong.find((b) => b.ma === phongNhan)?.ten ?? phongNhan : null}
            />
          ),
        )}

        {dangChay && <TienTrinhChat buoc={buoc} />}
        <div ref={cuoi} />
      </div>

      <footer className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <div className="relative">
          <textarea
            value={nhap}
            onChange={(e) => {
              setNhap(e.target.value)
              // Mở bảng @ khi con trỏ đang ở ngay sau một @ chưa đóng. Bắt
              // cả chuỗi đang gõ dở để lọc dần, chứ không chỉ mỗi ký tự @.
              setHienAt(dsTruong.length > 0 && /@[^\s@]*$/.test(e.target.value))
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && hienAt) { e.preventDefault(); setHienAt(false); return }
              // Enter khi bảng @ đang mở là chọn người, không phải gửi câu.
              // Thiếu nhánh này thì gõ @ rồi Enter là gửi nửa câu đi.
              if (e.key === 'Enter' && !e.shiftKey) {
                if (hienAt) { e.preventDefault(); return }
                e.preventDefault()
                void gui()
              }
            }}
            rows={2}
            placeholder="Ví dụ: viết 3 bài cho dự án A trước thứ 6 — gõ @ để gọi trưởng phòng"
            className="w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-[13.5px] outline-none transition focus:border-ask-400 focus:ring-2 focus:ring-ask-100 dark:border-zinc-700 dark:bg-zinc-900"
          />
          {hienAt && (() => {
            const go = nhap.match(/@([^\s@]*)$/)?.[1]?.toLowerCase() ?? ''
            const loc = dsTruong.filter(
              (t) => !go || t.ho_ten.toLowerCase().includes(go) || t.phong_ten.toLowerCase().includes(go))
            if (!loc.length) return null
            return (
              <ul
                data-o="bang-at"
                className="absolute bottom-full z-20 mb-1 max-h-56 w-72 overflow-auto rounded-xl border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
              >
                {loc.map((t) => (
                  <li key={t.nguoi_id}>
                    <button
                      type="button"
                      onClick={() => chonTruong(t)}
                      className="block w-full px-3 py-1.5 text-left text-[13px] hover:bg-zinc-50 dark:hover:bg-zinc-800"
                    >
                      <span className="font-medium">{t.ho_ten}</span>
                      <span className="ml-1.5 text-[11.5px] text-zinc-500">trưởng phòng {t.phong_ten}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          })()}
        </div>
        {(tep.length > 0 || loiTep.length > 0) && (
          <div className="mt-2 space-y-1.5">
            {tep.map((t) => (
              <div key={t.ten}
                className="rounded-lg bg-zinc-100 px-2.5 py-1.5 text-[12px] dark:bg-zinc-800">
                <div className="flex items-center gap-2">
                  <Icon name="folder" className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  <span className="truncate text-zinc-700 dark:text-zinc-200">{t.ten}</span>
                  <span className="shrink-0 text-zinc-400">
                    {t.soChuGoc.toLocaleString('vi-VN')} ký tự
                  </span>
                  <button type="button" aria-label={`Bỏ ${t.ten}`}
                    onClick={() => setTep((cu) => cu.filter((x) => x.ten !== t.ten))}
                    className="ml-auto shrink-0 rounded px-1.5 text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-700">
                    ✕
                  </button>
                </div>
                {/* Khoe TÊN THẬT của từng sheet. Excel không cho dấu / trong
                    tên sheet, nên tên người dùng nhớ thường khác tên trong
                    sổ — thấy tên thật thì họ gõ đúng ngay, khỏi đoán. */}
                {t.sheet && t.sheet.length > 0 && (
                  <p className="mt-1 pl-5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {t.sheet.length} sheet: {t.sheet.join(' · ')}
                  </p>
                )}
              </div>
            ))}
            {/* Tệp không nhận được thì nói THẲNG ra và mách cách khác. Nuốt
                lặng lẽ thì người dùng tưởng AI đã đọc rồi mới trả lời. */}
            {loiTep.map((l) => (
              <p key={l} className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[12px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                {l}
              </p>
            ))}
          </div>
        )}

        {hienDrive && (
          <div className="mt-2 rounded-xl border border-zinc-200 p-2.5 dark:border-zinc-700">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={linkDrive}
                onChange={(e) => setLinkDrive(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void themDrive() } }}
                placeholder="https://docs.google.com/document/d/..."
                aria-label="Link Google Drive"
                className="min-w-[14rem] flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-ask-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <button type="button" onClick={() => void themDrive()} disabled={dangTaiDrive}
                className="rounded-lg bg-ask-600 px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-40">
                {dangTaiDrive ? 'Đang đọc…' : 'Đọc'}
              </button>
            </div>
            <p className="mt-1.5 text-[11.5px] text-zinc-500 dark:text-zinc-400">
              Tài liệu phải mở quyền <b>Bất kỳ ai có đường liên kết</b> (Người xem).
              Tài liệu riêng tư thì Google không cho tải, và app sẽ báo chứ không đoán.
            </p>
          </div>
        )}

        {/* Câu mẫu ở ngay trên ô nhập, và chỉ hiện khi chưa nói gì — gợi ý
            cho người mới, nhưng không chắn đường khi đang làm việc. */}
        {goiY.length > 0 && luot.length === 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {goiY.map((g) => (
              <button key={g} type="button" onClick={() => setNhap(g)}
                className="rounded-full border border-zinc-200 px-3 py-1.5 text-[12px] text-zinc-600 transition hover:border-ask-300 hover:text-ask-700 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-ask-500/40 dark:hover:text-ask-300">
                {g.length > 58 ? g.slice(0, 58) + '…' : g}
              </button>
            ))}
          </div>
        )}

        {hienKho && (
          <div data-o="kho-tep-chat"
            className="mb-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="text-[12.5px] text-zinc-500 dark:text-zinc-400">
              Tệp phòng này đã tải lên kho. Chọn là đính thẳng vào câu, khỏi
              tải lên lần nữa.
            </p>
            {loiKho && <p className="mt-2 text-[12.5px] text-ember-600">{loiKho}</p>}
            {kho === null && (
              <p className="mt-2 text-[13px] text-zinc-400">Đang đọc kho…</p>
            )}
            {kho !== null && kho.length === 0 && !loiKho && (
              <p className="mt-2 text-[13px] text-zinc-400">
                Kho của phòng chưa có tệp nào cho dự án này. Tải lên ở màn Kho tệp.
              </p>
            )}
            <div className="mt-2 max-h-52 overflow-auto">
              {(kho ?? []).map((t) => (
                <button key={t.id} type="button"
                  onClick={() => dinhTuKho(t)}
                  aria-label={`Đính tệp ${t.ten} từ kho`}
                  disabled={!t.doc_duoc || !t.chu}
                  className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-zinc-50 disabled:opacity-45 dark:hover:bg-zinc-800">
                  <Icon name="folder" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  <span className="min-w-0">
                    <span className="text-zinc-800 dark:text-zinc-100">{t.ten}</span>
                    <span className="ml-1.5 text-[11.5px] text-zinc-400">
                      {t.doc_duoc && t.chu
                        ? `${t.chu.length.toLocaleString('vi-VN')} ký tự`
                        : 'chưa rút được chữ'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {hienChuan && (
          <div className="mb-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="text-[12.5px] text-zinc-500 dark:text-zinc-400">
              Chọn skill thì AI làm ĐÚNG tiêu chí trong đó. Không chọn thì AI làm theo
              hiểu biết chung.
            </p>
            {rChuan.dangTai && <p className="mt-2 text-[13px] text-zinc-400">Đang tải…</p>}
            {!rChuan.dangTai && !(rChuan.duLieu ?? []).length && (
              <p className="mt-2 text-[13px] text-zinc-500 dark:text-zinc-400">
                Kho skill đang trống. Vào <b>Cài đặt → Kho skill</b> để nhập skill,
                hoặc chạy tệp <code>supabase/seed/chuan_skill.sql</code> để nạp 12 skill
                nghề có sẵn.
              </p>
            )}
            <div className="mt-2 max-h-52 space-y-1 overflow-y-auto">
              {(rChuan.duLieu ?? []).map((c) => (
                <label key={c.ma}
                  className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-[13px] hover:bg-zinc-50 dark:hover:bg-zinc-800">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={chonChuan.includes(c.ma)}
                    onChange={(e) => setChonChuan((cu) =>
                      e.target.checked ? [...cu, c.ma] : cu.filter((x) => x !== c.ma))}
                  />
                  <span className="min-w-0">
                    <span className="text-zinc-800 dark:text-zinc-100">{c.ten}</span>
                    <span className="ml-1.5 text-[11.5px] text-zinc-400">{c.ma}</span>
                  </span>
                </label>
              ))}
            </div>
            {chonChuan.length > 0 && (
              <button type="button" onClick={() => setChonChuan([])}
                className="mt-2 text-[12.5px] text-zinc-500 underline hover:text-zinc-700 dark:text-zinc-400">
                Bỏ chọn hết
              </button>
            )}
          </div>
        )}

        {/* flex-wrap để bảng chọn model (w-full) rơi xuống dòng riêng, chứ
            không bị bóp lại trong hàng nút. */}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHienChuan((v) => !v)}
            aria-expanded={hienChuan}
            className={`rounded-lg border px-2.5 py-1.5 text-[12.5px] transition ${
              chonChuan.length
                ? 'border-ask-300 bg-ask-50 text-ask-700 dark:border-ask-500/40 dark:bg-ask-950 dark:text-ask-200'
                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            {chonChuan.length ? `Skill (${chonChuan.length})` : '+ Skill'}
          </button>
          <input ref={oTep} type="file" multiple hidden
            aria-label="Chọn tệp đính kèm"
            onChange={(e) => void themTep(e.target.files)} />
          <button type="button" onClick={() => oTep.current?.click()}
            title="Đính kèm tệp chữ: txt, md, csv, json, html… PDF và Word thì dán nội dung vào ô chat."
            className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 transition hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300">
            + Tệp
          </button>
          {phongMa && (
            <button type="button" onClick={() => void moKho()}
              aria-expanded={hienKho}
              title="Chọn tệp đã có trong kho của phòng, khỏi tải lên lại"
              className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 transition hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300">
              + Kho tệp
            </button>
          )}
          <button type="button" onClick={() => setHienDrive((v) => !v)}
            title="Dán link Google Tài liệu, Trang tính hoặc Trình chiếu đã mở quyền xem"
            className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-[12px] font-medium text-zinc-600 transition hover:border-zinc-300 dark:border-zinc-700 dark:text-zinc-300">
            + Google Drive
          </button>
          <ChonModel chon={epMoHinh} doiChon={(ma, nha) => { setEpMoHinh(ma); setEpNha(nha) }} />
          {duyetDuoc && dsPhong.length > 0 && (
            <select
              data-o="chon-phong"
              value={phongNhan}
              onChange={(e) => setPhongNhan(e.target.value)}
              title="Giao việc sang phòng khác. Để «Tự nhận diện» thì app tự tra theo skill, không ra thì lấy phòng của bạn."
              className={`rounded-lg border px-2 py-1.5 text-[12px] font-medium transition ${
                phongNhan
                  ? 'border-ask-300 bg-ask-50 text-ask-700 dark:border-ask-500/40 dark:bg-ask-950 dark:text-ask-200'
                  : 'border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:bg-transparent dark:text-zinc-300'
              }`}
            >
              <option value="">Phòng: tự nhận diện</option>
              {dsPhong.map((b) => (
                <option key={b.ma} value={b.ma}>Giao cho: {b.ten}</option>
              ))}
            </select>
          )}
          <p className="text-[11.5px] text-zinc-400">
            Agent không tự ghi gì. Bạn xác nhận, rồi quản lý duyệt.
          </p>
          <button
            // Mốc cố định cho bộ kiểm: trang chủ có nút khác cũng chứa chữ
            // "Gửi" (câu gợi ý "…gửi khách…"), bắt theo chữ là bắt nhầm.
            data-o="gui-chat"
            onClick={() => void gui()}
            disabled={!nhap.trim() || dangChay}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition enabled:hover:bg-ask-700 disabled:opacity-40"
          >
            <Icon name="send" className="h-3.5 w-3.5" /> Gửi
          </button>
        </div>
      </footer>
    </div>
  )
}

function TraLoi({
  luot,
  dangGhi,
  xacNhan,
  giaoAI,
  chiXem,
  tenPhongNhan,
}: {
  luot: Extract<Luot, { ai: 'agent' }>
  dangGhi: boolean
  xacNhan: () => void
  giaoAI: (g: GiaoAiCanChay) => void
  chiXem: boolean
  /** Tên phòng người dùng đã chọn ở ô chat, null nếu để app tự nhận diện. */
  tenPhongNhan: string | null
}) {
  const kq = luot.kq
  return (
    <div className="max-w-[90%] space-y-3">
      {/* Tiến trình ở LẠI sau khi xong, đặt trước câu trả lời: đọc từ trên
          xuống là thấy app đã đi qua những gì rồi mới tới kết quả. */}
      {luot.buoc?.length ? <TienTrinhChat buoc={luot.buoc} xong /> : null}
      <div
        className={`rounded-2xl rounded-bl-sm border px-4 py-3 text-[13.5px] ${
          luot.loi
            ? 'border-ember-200 bg-ember-50 text-ember-900 dark:border-ember-900 dark:bg-ember-950/40 dark:text-ember-200'
            : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900'
        }`}
      >
        <p>{luot.chu}</p>

        {kq && (
          <p className="mt-1.5 text-[11.5px] text-zinc-400">
            {kq.nguon === 'llm'
              ? `Hiểu bằng ${NHAN_BEN[kq.ben ?? ''] ?? 'mô hình'}`
              : 'Hiểu bằng bộ luật'}
          </p>
        )}

        {kq?.canhBao && (
          <p className="mt-2 rounded-lg bg-gold-50 px-3 py-2 text-[12px] text-gold-900 dark:bg-gold-950/30 dark:text-gold-200">
            {kq.canhBao}
          </p>
        )}

        {kq?.hoiLai.map((h, i) => (
          <p
            key={i}
            className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-[12.5px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          >
            {h}
          </p>
        ))}
      </div>

      {kq?.giaoAi.map((g) => (
        <GiaoViecChoAI
          key={g.viecId}
          g={g}
          kq={luot.chay?.[g.viecId]}
          loi={luot.loiChay?.[g.viecId]}
          dangChay={luot.dangChayViec === g.viecId}
          chiXem={chiXem}
          chay={() => giaoAI(g)}
        />
      ))}

      {kq && (kq.viecMoi.length > 0 || kq.duAnMoi.length > 0 || kq.baoNghi.length > 0 || kq.lichThu) && (
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          {/* Dự án mới để TRÊN danh sách việc: nó là thứ nặng hơn, tạo ra là
              cả công ty thấy, nên người duyệt phải đọc nó trước. */}
          {kq.duAnMoi.length > 0 && (
            <div className="mb-3 rounded-xl border border-gold-200 bg-gold-50/70 p-3 dark:border-gold-500/30 dark:bg-gold-500/10">
              <h3 className="text-[12.5px] font-semibold text-zinc-800 dark:text-zinc-100">
                Dự án chưa có, sẽ tạo mới ({kq.duAnMoi.length})
              </h3>
              <ul className="mt-1.5 space-y-0.5">
                {kq.duAnMoi.map((d) => (
                  <li key={d.ma} className="text-[12.5px] text-zinc-700 dark:text-zinc-200">
                    {d.ten} <span className="text-zinc-400">mã {d.ma}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                Dự án mới chưa gắn khách hàng. Vào <b>Khách hàng</b> để gắn sau.
                Chỉ tài khoản quản trị tạo được dự án.
              </p>
            </div>
          )}

          {kq.viecMoi.length > 0 && (
            <>
              <h3 className="text-[12.5px] font-semibold text-zinc-700 dark:text-zinc-200">
                Việc sẽ tạo ({kq.viecMoi.length})
              </h3>
              <ul className="mt-2 space-y-1">
                {kq.viecMoi.map((v, i) => (
                  <Fragment key={i}>
                  {/* Giai đoạn là DÒNG TIÊU ĐỀ riêng, chỉ in khi đổi so với
                      dòng trên. Để nhãn nằm cùng hàng với việc thì dòng đầu
                      mỗi cụm thụt khác hẳn các dòng sau, nhìn một kế hoạch 40
                      việc thành răng cưa. */}
                  {v.giai_doan && v.giai_doan !== kq.viecMoi[i - 1]?.giai_doan && (
                    <li className={`text-[11px] font-semibold uppercase tracking-wide
                      text-zinc-500 dark:text-zinc-400 ${i ? 'pt-2' : ''}`}>
                      {v.giai_doan}
                    </li>
                  )}
                  {/* data-o: mốc cho kit đo lường đếm đúng số việc app dựng
                      ra. Đếm bằng chữ trên màn thì việc không có hạn sẽ bị bỏ
                      sót, và kết quả của lượt chat trước còn trên màn cũng bị
                      đếm lẫn vào. */}
                  <li data-o="viec-moi"
                      className="flex flex-wrap items-baseline gap-2 text-[12.5px]">
                    <span>{v.ten}</span>
                    <span className={v.gio_tam_tinh
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-zinc-400'}>
                      {v.gio_uoc}h{v.gio_tam_tinh ? ' tạm tính' : ''}
                    </span>
                    {v.han && <span className="text-zinc-400">hạn {nhanNgay(v.han)}</span>}
                    {v.trung && (
                      <span className="text-ember-700 dark:text-ember-400">
                        đã có việc «{v.trung.ten}»
                        {v.trung.han ? ` hạn ${nhanNgay(v.trung.han)}` : ''}
                      </span>
                    )}
                  </li>
                  </Fragment>
                ))}
              </ul>
            </>
          )}

          {kq.viecMoi.some((v) => v.trung) && (
            <p className="mt-2 text-[11.5px] text-ember-700 dark:text-ember-400">
              {kq.viecMoi.filter((v) => v.trung).length} việc trong kế hoạch
              trùng tên với việc đang mở của dự án. App KHÔNG tự bỏ — trùng tên
              chưa chắc trùng việc. Xem lại rồi sửa câu nếu không muốn tạo.
            </p>
          )}

          {kq.viecMoi.some((v) => v.gio_tam_tinh) && (
            <p className="mt-2 text-[11.5px] text-amber-700 dark:text-amber-400">
              Việc ghi «tạm tính» là app tự đặt {
                kq.viecMoi.find((v) => v.gio_tam_tinh)?.gio_uoc
              }h vì chưa biết nó mất bao lâu. Sửa được ở Bảng việc sau khi
              tạo, hoặc nói rõ số giờ trong câu rồi gửi lại.
            </p>
          )}

          {kq.baoNghi.map((n, i) => (
            <p key={i} className="text-[12.5px]">
              Ghi nghỉ {nhanNgay(n.tu_ngay)}
              {n.den_ngay !== n.tu_ngay && ` → ${nhanNgay(n.den_ngay)}`}
            </p>
          ))}

          {kq.lichThu && kq.lichThu.canhBao.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-xl bg-gold-50 p-3 dark:bg-gold-950/30">
              {kq.lichThu.canhBao.slice(0, 5).map((c, i) => (
                <li key={i} className="text-[12px] text-gold-900 dark:text-gold-200">
                  <span className="font-medium">{NHAN_CANH_BAO[c.loai] ?? c.loai}:</span>{' '}
                  {c.thong_diep}
                </li>
              ))}
            </ul>
          )}

          {luot.xong ? (
            <p className="mt-3 rounded-lg bg-ask-50 px-3 py-2 text-[12.5px] text-ask-800 dark:bg-ask-950 dark:text-ask-200">
              {luot.xong}
            </p>
          ) : (
            <>
            {/* Nói rõ việc sẽ vào phòng nào TRƯỚC khi ghi. Việc vào nhầm
                phòng thì không ai ở phòng đúng nhìn thấy nó. */}
            {kq.viecMoi.length > 0 && (
              <p className="mt-3 text-[12px] text-zinc-500 dark:text-zinc-400">
                {tenPhongNhan
                  ? <>Việc sẽ vào phòng <b>{tenPhongNhan}</b>.</>
                  : 'Phòng của việc do app tự nhận diện theo skill; không tra được thì lấy phòng của bạn.'}
              </p>
            )}
            <button
              onClick={xacNhan}
              disabled={dangGhi}
              className="mt-3 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
            >
              {dangGhi ? 'Đang ghi…' : 'Xác nhận và gửi duyệt'}
            </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Khối giao một việc cho model, và hiện lại tiến trình nó đã chạy.
 *
 * Vì sao phải hiện tiến trình: model viết ra một bản audit nhìn rất chắc chắn,
 * nhưng nếu nó không mở được trang nào thì bản đó là suy đoán. Người đọc phải
 * thấy được nó đã tra những gì mới biết có tin được hay không.
 */
function GiaoViecChoAI({
  g,
  kq,
  loi,
  dangChay,
  chiXem,
  chay,
}: {
  g: GiaoAiCanChay
  kq?: KetQuaChayViec
  loi?: string
  dangChay: boolean
  chiXem: boolean
  chay: () => void
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="text-[12.5px] font-semibold text-zinc-700 dark:text-zinc-200">
        Giao cho AI làm
      </h3>
      <p className="mt-1 text-[13px] text-zinc-800 dark:text-zinc-100">{g.tenViec}</p>
      <p className="text-[12px] text-zinc-400">
        {g.chuanMa ? `bước ${g.chuanMa}` : 'chưa gắn bước'}
        {g.tenMien && ` · ${g.tenMien}`}
      </p>

      {g.vuong && (
        <p className="mt-2 rounded-lg bg-gold-50 px-3 py-2 text-[12.5px] text-gold-900 dark:bg-gold-950/30 dark:text-gold-200">
          {g.vuong}
        </p>
      )}

      {!kq && g.canChay && chiXem && (
        // Chặn thật nằm ở hàm lam-viec, chỗ này chỉ để khỏi hiện một cái nút
        // bấm vào là báo lỗi.
        <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-2 text-[12.5px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          Tài khoản chỉ xem không giao việc cho AI được. Nhờ quản lý hoặc người
          được giao việc này bấm chạy.
        </p>
      )}

      {!kq && g.canChay && !chiXem && (
        <>
          <p className="mt-2 text-[11.5px] text-zinc-400">
            Model sẽ mở trang thật trên {g.tenMien} và tốn token. Sản phẩm nộp vào
            việc, chờ Kaizen chấm — không tự đổi trạng thái việc.
          </p>
          <button
            onClick={chay}
            disabled={dangChay}
            className="mt-2.5 rounded-lg bg-ask-600 px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-ask-700 disabled:opacity-50"
          >
            {dangChay ? 'Model đang chạy…' : 'Cho AI làm'}
          </button>
        </>
      )}

      {dangChay && (
        <p className="mt-2 flex items-center gap-2 text-[12.5px] text-zinc-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-ask-500" />
          Đang mở trang và đối chiếu chuẩn. Việc này có thể mất một phút.
        </p>
      )}

      {loi && (
        <p className="mt-2 rounded-lg bg-ember-50 px-3 py-2 text-[12.5px] text-ember-900 dark:bg-ember-950/40 dark:text-ember-200">
          {loi}
        </p>
      )}

      {kq && (
        <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <TienTrinhChay kq={kq} />
        </div>
      )}
    </div>
  )
}

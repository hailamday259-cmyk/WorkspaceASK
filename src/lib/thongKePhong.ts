/**
 * Tính số cho dashboard từng phòng.
 *
 * Tách khỏi React có chủ đích, đúng nếp của chayDuoc.ts: số liệu vẽ lên biểu
 * đồ mà sai thì nhìn bằng mắt không phát hiện được — một cột cao hơn cột kia
 * trông vẫn hợp lý. Hàm thuần thì npm test chốt được từng con số.
 *
 * Mọi hàm ở đây nhận "hôm nay" làm tham số thay vì gọi new Date() bên trong.
 * Nếu đọc giờ hệ thống thì bộ kiểm chạy lúc 23:59 và lúc 00:01 cho ra hai kết
 * quả khác nhau, và sẽ có ngày nó hỏng mà không ai hiểu vì sao.
 */

export type TrangThaiViec =
  | 'chua_lam' | 'dang_lam' | 'ai_dang_chay' | 'cho_nguoi'
  | 'dang_dung' | 'xong' | 'huy'

export interface ViecThongKe {
  id: string
  trang_thai: TrangThaiViec
  gio_uoc: number | null
  han: string | null
  xong_luc: string | null
  tu_agent: boolean | null
  chuan_ma: string | null
  phong_ban_ma: string | null
}

/** Mốc ngày theo giờ địa phương, dạng YYYY-MM-DD. Không dùng toISOString():
 *  nó đổi sang UTC, nên 7 giờ sáng ở Việt Nam thành ngày hôm trước. */
export function ngayDiaPhuong(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Việc đang chạy, tính cả lượt AI đang chạy. */
const DANG_CHAY: TrangThaiViec[] = ['dang_lam', 'ai_dang_chay']

export interface BonOSo {
  dangLam: number
  choNguoi: number
  treHan: number
  xongTuanNay: number
}

/**
 * Bốn ô số đầu dashboard.
 *
 * Trễ hạn CỐ Ý không tính việc đã xong hay đã huỷ, kể cả khi xong muộn. Ô này
 * để trả lời "giờ còn gì đang cháy", không phải "đã từng muộn bao nhiêu lần".
 * Việc xong muộn thuộc về báo cáo chất lượng, đếm lẫn vào đây thì con số chỉ
 * tăng mãi và không ai nhìn nữa.
 */
export function bonOSo(ds: ViecThongKe[], homNay: Date): BonOSo {
  const moc = ngayDiaPhuong(homNay)
  const bayNgayTruoc = new Date(homNay)
  bayNgayTruoc.setDate(bayNgayTruoc.getDate() - 7)
  const mocTuan = ngayDiaPhuong(bayNgayTruoc)

  let dangLam = 0, choNguoi = 0, treHan = 0, xongTuanNay = 0
  for (const v of ds) {
    if (DANG_CHAY.includes(v.trang_thai)) dangLam++
    if (v.trang_thai === 'cho_nguoi') choNguoi++
    if (v.trang_thai !== 'xong' && v.trang_thai !== 'huy'
        && v.han && v.han.slice(0, 10) < moc) treHan++
    if (v.trang_thai === 'xong' && v.xong_luc
        && v.xong_luc.slice(0, 10) > mocTuan) xongTuanNay++
  }
  return { dangLam, choNguoi, treHan, xongTuanNay }
}

export interface CotNgay {
  ngay: string
  nhan: string
  ai: number
  nguoi: number
}

/**
 * Việc xong theo từng ngày, 14 ngày gần nhất, tách AI và người.
 *
 * Trả về đủ 14 ngày kể cả ngày không có việc nào: biểu đồ cột mà bỏ qua ngày
 * rỗng thì trục thời gian co lại và hai ngày cách nhau một tuần trông như
 * liền nhau.
 */
export function cotMuoiBonNgay(ds: ViecThongKe[], homNay: Date, soNgay = 14): CotNgay[] {
  const khung = new Map<string, CotNgay>()
  for (let i = soNgay - 1; i >= 0; i--) {
    const d = new Date(homNay)
    d.setDate(d.getDate() - i)
    const ngay = ngayDiaPhuong(d)
    khung.set(ngay, { ngay, nhan: `${d.getDate()}/${d.getMonth() + 1}`, ai: 0, nguoi: 0 })
  }
  for (const v of ds) {
    if (v.trang_thai !== 'xong' || !v.xong_luc) continue
    const o = khung.get(v.xong_luc.slice(0, 10))
    if (!o) continue
    if (v.tu_agent) o.ai++; else o.nguoi++
  }
  return [...khung.values()]
}

export interface GioAgent {
  agentMa: string
  gio: number
  soViec: number
}

/**
 * Giờ ước tính đã gom theo agent.
 *
 * `traAgent` tra agent từ bước chuẩn — truyền vào chứ không tự gọi CSDL, để
 * hàm này vẫn kiểm được mà không cần kết nối.
 *
 * Việc chưa khai gio_uoc tính 0 giờ nhưng VẪN ĐẾM vào soViec. Bỏ hẳn nó đi
 * thì thanh của một agent ngắn mà không ai biết là do ít việc hay do chưa ai
 * khai giờ — hai chuyện rất khác nhau.
 */
export function gioTheoAgent(
  ds: ViecThongKe[],
  traAgent: (chuanMa: string) => string | null,
): GioAgent[] {
  const gom = new Map<string, GioAgent>()
  for (const v of ds) {
    if (!v.chuan_ma) continue
    const a = traAgent(v.chuan_ma)
    if (!a) continue
    const o = gom.get(a) ?? { agentMa: a, gio: 0, soViec: 0 }
    o.gio += v.gio_uoc ?? 0
    o.soViec++
    gom.set(a, o)
  }
  return [...gom.values()].sort((x, y) => y.gio - x.gio)
}

export interface TiLeAI {
  ai: number
  nguoi: number
  tong: number
  phanTramAI: number
}

/**
 * Tỉ lệ việc AI chạy so với người làm, TRÊN VIỆC ĐÃ XONG.
 *
 * Chỉ đếm việc đã xong: việc đang chờ thì chưa biết cuối cùng ai làm, gộp vào
 * sẽ ra một tỉ lệ đoán chứ không phải đo.
 */
export function tiLeAI(ds: ViecThongKe[]): TiLeAI {
  let ai = 0, nguoi = 0
  for (const v of ds) {
    if (v.trang_thai !== 'xong') continue
    if (v.tu_agent) ai++; else nguoi++
  }
  const tong = ai + nguoi
  return { ai, nguoi, tong, phanTramAI: tong === 0 ? 0 : Math.round((ai / tong) * 100) }
}

/**
 * Việc đang kẹt: chờ người, hoặc đã quá hạn mà chưa xong.
 *
 * Trả về chính các bản ghi để màn hiện tên và hạn, sắp theo hạn gần nhất
 * trước — việc sắp cháy đứng trên đầu, việc không có hạn xuống cuối.
 */
export function vieckKet(ds: ViecThongKe[], homNay: Date): ViecThongKe[] {
  const moc = ngayDiaPhuong(homNay)
  return ds
    .filter((v) => {
      if (v.trang_thai === 'xong' || v.trang_thai === 'huy') return false
      if (v.trang_thai === 'cho_nguoi') return true
      return Boolean(v.han && v.han.slice(0, 10) < moc)
    })
    .sort((a, b) => (a.han ?? '9999').localeCompare(b.han ?? '9999'))
}

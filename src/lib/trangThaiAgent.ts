/**
 * Nhớ lần gần nhất app NÓI CHUYỆN ĐƯỢC với hàm agent, để chân thanh bên
 * khỏi nói sai.
 *
 * Trước đây dòng đó ghi cứng "Máy agent: chưa nối", nên thử kết nối xong,
 * màn hình báo xanh "Nối được" mà góc dưới vẫn "chưa nối". Hai chỗ nói hai
 * kiểu thì người dùng tin chỗ nào?
 *
 * KHÔNG tự gọi model để dò trạng thái. Mỗi lần dò là một lần tốn tiền; dòng
 * trạng thái ở góc màn hình không đáng. Nên ở đây chỉ GHI LẠI kết quả của
 * những lần app vốn đã gọi: nút Thử kết nối, và mỗi lượt chat.
 *
 * Vì thế dòng này nói "nối được LÚC …", chứ không nói "đang nối". Nó là
 * tin tức của lần gọi gần nhất, không phải một lời hứa về lúc này.
 *
 * Khoá API không đi qua đây. Chỉ có: nối được hay không, lúc nào, model nào,
 * và lý do hỏng — lý do do chính app sinh ra, không phải thân phản hồi.
 */

const KHOA = 'ask_trang_thai_agent'

export type Trang = 'chua_thu' | 'noi' | 'hong'

export interface TrangThaiAgent {
  trang: Trang
  luc: string | null
  moHinh: string | null
  lyDo: string | null
}

const CHUA: TrangThaiAgent = { trang: 'chua_thu', luc: null, moHinh: null, lyDo: null }

type Nghe = (t: TrangThaiAgent) => void
const nguoiNghe = new Set<Nghe>()

export function nghoTrangThai(f: Nghe): () => void {
  nguoiNghe.add(f)
  return () => { nguoiNghe.delete(f) }
}

function bao(t: TrangThaiAgent) {
  for (const f of [...nguoiNghe]) {
    try { f(t) } catch { /* một người nghe hỏng không được kéo cả đám theo */ }
  }
}

/** Đọc trạng thái đã nhớ. Hỏng kho thì coi như chưa thử, không ném lỗi. */
export function docTrangThai(): TrangThaiAgent {
  try {
    const t = localStorage.getItem(KHOA)
    if (!t) return CHUA
    const o = JSON.parse(t) as Partial<TrangThaiAgent>
    if (o.trang !== 'noi' && o.trang !== 'hong') return CHUA
    return {
      trang: o.trang,
      luc: typeof o.luc === 'string' ? o.luc : null,
      moHinh: typeof o.moHinh === 'string' ? o.moHinh : null,
      lyDo: typeof o.lyDo === 'string' ? o.lyDo : null,
    }
  } catch {
    return CHUA
  }
}

function ghi(t: TrangThaiAgent) {
  try { localStorage.setItem(KHOA, JSON.stringify(t)) } catch { /* chế độ riêng tư */ }
  bao(t)
}

export function ghiNhanNoi(moHinh?: string | null): void {
  ghi({ trang: 'noi', luc: new Date().toISOString(), moHinh: moHinh ?? null, lyDo: null })
}

export function ghiNhanHong(lyDo: string): void {
  ghi({ trang: 'hong', luc: new Date().toISOString(), moHinh: null, lyDo })
}

/** Giờ phút ngày tháng, để người đọc biết tin này cũ hay mới. */
export function khiNao(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const hai = (n: number) => String(n).padStart(2, '0')
  const homNay = new Date()
  const cungNgay = d.toDateString() === homNay.toDateString()
  const gio = `${hai(d.getHours())}:${hai(d.getMinutes())}`
  return cungNgay ? gio : `${gio} ${hai(d.getDate())}/${hai(d.getMonth() + 1)}`
}

/** Chữ hiện ở chân thanh bên, và màu chấm. */
export function cauTrangThai(t: TrangThaiAgent): { chu: string; mau: string; nhac: string } {
  if (t.trang === 'noi') {
    return {
      chu: `Máy agent: đã nối${t.luc ? ` · ${khiNao(t.luc)}` : ''}`,
      mau: 'bg-emerald-500',
      nhac: `Lần gọi gần nhất thành công lúc ${khiNao(t.luc)}`
        + `${t.moHinh ? `, model ${t.moHinh}` : ''}. Bấm để mở màn Máy agent.`,
    }
  }
  if (t.trang === 'hong') {
    return {
      chu: `Máy agent: không nối được${t.luc ? ` · ${khiNao(t.luc)}` : ''}`,
      mau: 'bg-rose-500',
      nhac: `${t.lyDo ?? 'Lần gọi gần nhất thất bại.'} Bấm để mở màn Máy agent.`,
    }
  }
  return {
    chu: 'Máy agent: chưa thử',
    mau: 'bg-zinc-400',
    nhac: 'Chưa lần nào gọi tới hàm agent từ trình duyệt này. '
      + 'Bấm để mở màn Máy agent rồi bấm Thử kết nối.',
  }
}

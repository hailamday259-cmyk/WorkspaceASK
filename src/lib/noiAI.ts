/**
 * Màn "Máy agent": nhập nơi nối AI rồi dựng sẵn lệnh để dán.
 *
 * MỘT RÀNG BUỘC KHÔNG BỎ ĐƯỢC: khoá API không được lưu vào CSDL, cũng không
 * được nằm trong bundle trình duyệt. Hàm Edge đọc khoá từ Supabase secrets —
 * chỗ duy nhất trình duyệt không với tới. Lưu khoá vào một bảng thì AI CÓ
 * CHẠY, nên nhìn như làm đúng; nhưng bảng nào trình duyệt đọc được thì khoá
 * cũng theo về máy từng người, và ai xem được bảng là dùng được khoá của công
 * ty. Nên ô khoá ở đây CHỈ dựng lệnh để dán, gõ xong không lưu đi đâu cả.
 *
 * Ô địa chỉ (Railway, bộ chạy) cũng vậy: hàm Edge đọc từ secrets chứ không
 * đọc CSDL, nên lưu vào bảng là lưu một thứ không ai dùng — tưởng đã nối mà
 * thật ra chưa.
 */

export type NhaCungCap = 'claude' | 'openai' | 'gemini' | 'ask_chat'

export const NHAN_NHA: Record<NhaCungCap, string> = {
  claude: 'Claude (Anthropic)',
  openai: 'OpenAI',
  gemini: 'Gemini (Google)',
  ask_chat: 'Dịch vụ chat của công ty (Railway)',
}

export interface CauHinhNoi {
  nha: NhaCungCap
  khoa: string
  moHinh: string
  /** Địa chỉ riêng: Azure OpenAI, hoặc một cổng trung gian của công ty. */
  gocRieng: string
  chatUrl: string
  chatMatKhau: string
  boChayUrl: string
}

export const TRONG: CauHinhNoi = {
  nha: 'openai', khoa: '', moHinh: '', gocRieng: '',
  chatUrl: '', chatMatKhau: '', boChayUrl: '',
}

export interface LoiNoi { truong: string; cau: string }

/**
 * Moi mã dự án Supabase ra từ địa chỉ app đang gọi.
 *
 * Để ghim mọi lệnh vào ĐÚNG dự án app đang dùng. Không ghim thì lệnh chạy
 * trên dự án mà máy đang "link" — và link sang dự án khác là lỗi im lặng
 * nhất: deploy báo thành công, secret đặt xong, mà app vẫn không thấy hàm
 * đâu, vì nó gọi sang dự án kia.
 *
 * Tên miền riêng hoặc Supabase tự dựng thì không moi được mã — trả null, và
 * lệnh bỏ cờ ghim thay vì đoán một mã sai.
 */
export function maDuAn(url: string | undefined): string | null {
  if (!url) return null
  try {
    const h = new URL(url).hostname
    const m = /^([a-z]{20})\.supabase\.(co|in|red)$/.exec(h)
    return m ? m[1] : null
  } catch { return null }
}

/** Địa chỉ phải là https, và không được trỏ vào máy nội bộ. */
export function soatUrl(u: string): string | null {
  if (!u.trim()) return null
  let url: URL
  try { url = new URL(u.trim()) } catch { return 'Không phải một địa chỉ hợp lệ.' }
  if (url.protocol !== 'https:') {
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return null
    return 'Phải bắt đầu bằng https:// — http thường gửi mật khẩu đi dạng chữ trần.'
  }
  // Chặn địa chỉ nội bộ: hàm Edge chạy trên máy Supabase, trỏ vào 10.x hay
  // 192.168.x là trỏ vào mạng của NGƯỜI KHÁC, không phải mạng công ty.
  if (/^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname))
    return 'Địa chỉ nội bộ — hàm Edge chạy trên máy Supabase nên không với tới.'
  return null
}

export function soatNoi(c: CauHinhNoi): LoiNoi[] {
  const loi: LoiNoi[] = []
  if (c.nha !== 'ask_chat' && !c.khoa.trim())
    loi.push({ truong: 'khoa', cau: 'Chưa có khoá API.' })
  if (c.nha === 'claude' && c.khoa.trim() && !c.khoa.trim().startsWith('sk-ant-'))
    loi.push({ truong: 'khoa', cau: 'Khoá Claude thường bắt đầu bằng sk-ant-.' })
  if (c.nha === 'openai' && c.khoa.trim() && !c.khoa.trim().startsWith('sk-'))
    loi.push({ truong: 'khoa', cau: 'Khoá OpenAI thường bắt đầu bằng sk-.' })
  if (c.nha === 'gemini' && c.khoa.trim() && !c.khoa.trim().startsWith('AIza'))
    loi.push({ truong: 'khoa', cau: 'Khoá Gemini thường bắt đầu bằng AIza.' })
  if (c.nha === 'ask_chat') {
    if (!c.chatUrl.trim()) loi.push({ truong: 'chatUrl', cau: 'Chưa có địa chỉ dịch vụ chat.' })
    if (!c.chatMatKhau.trim())
      loi.push({ truong: 'chatMatKhau', cau: 'Dịch vụ chat đòi mật khẩu ứng dụng.' })
  }
  for (const [truong, gt] of
       [['chatUrl', c.chatUrl], ['boChayUrl', c.boChayUrl], ['gocRieng', c.gocRieng]] as const) {
    const l = soatUrl(gt)
    if (l) loi.push({ truong, cau: l })
  }
  return loi
}

/** Che khoá khi hiện lên màn hình: chỉ còn đầu và đuôi. */
export function cheKhoa(k: string): string {
  const s = k.trim()
  if (!s) return ''
  if (s.length <= 12) return '•'.repeat(s.length)
  return `${s.slice(0, 7)}${'•'.repeat(10)}${s.slice(-4)}`
}

/**
 * Dựng lệnh đặt secret. `thatSu` false thì thay khoá bằng dấu chấm — dùng để
 * HIỆN LÊN MÀN HÌNH, vì khoá hiện nguyên vẹn là ai đứng sau lưng cũng đọc
 * được, và ảnh chụp màn hình thì đi khắp nơi.
 */
export function lenhDatSecret(
  c: CauHinhNoi, thatSu = false, ma: string | null = null,
): string[] {
  const k = (gt: string) => (thatSu ? gt.trim() : cheKhoa(gt))
  // Ghim vào đúng dự án app đang gọi. Cờ của Supabase CLI là --remote, không
  // phải --project-ref (đã soát bằng `supabase functions deploy --help`).
  const ghim = ma ? ` --remote=${ma}` : ''
  const d: string[] = [`npx supabase secrets set NHA_CUNG_CAP=${c.nha}${ghim}`]
  if (c.nha === 'claude' && c.khoa.trim())
    d.push(`npx supabase secrets set ANTHROPIC_API_KEY=${k(c.khoa)}${ghim}`)
  if (c.nha === 'openai' && c.khoa.trim())
    d.push(`npx supabase secrets set OPENAI_API_KEY=${k(c.khoa)}${ghim}`)
  if (c.nha === 'openai' && c.moHinh.trim())
    d.push(`npx supabase secrets set OPENAI_MODEL=${c.moHinh.trim()}${ghim}`)
  if (c.nha === 'openai' && c.gocRieng.trim())
    d.push(`npx supabase secrets set OPENAI_BASE_URL=${c.gocRieng.trim()}${ghim}`)
  if (c.nha === 'gemini' && c.khoa.trim())
    d.push(`npx supabase secrets set GEMINI_API_KEY=${k(c.khoa)}${ghim}`)
  if (c.nha === 'gemini' && c.moHinh.trim())
    d.push(`npx supabase secrets set GEMINI_MODEL=${c.moHinh.trim()}${ghim}`)
  if (c.nha === 'ask_chat') {
    if (c.chatUrl.trim())
      d.push(`npx supabase secrets set ASK_CHAT_URL=${c.chatUrl.trim()}${ghim}`)
    if (c.chatMatKhau.trim())
      d.push(`npx supabase secrets set ASK_CHAT_MAT_KHAU=${k(c.chatMatKhau)}${ghim}`)
  }
  if (c.boChayUrl.trim())
    d.push(`npx supabase secrets set BO_CHAY_URL=${c.boChayUrl.trim()}${ghim}`)
  // --use-api để Supabase tự gói hàm trên máy chủ: máy anh không chạy Docker
  // thì không có cờ này là hỏng.
  d.push(`npx supabase functions deploy agent --use-api${ghim}`)
  return d
}

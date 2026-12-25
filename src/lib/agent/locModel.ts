/**
 * Lọc và xếp danh sách model mà khoá API đang gán vào app nhìn thấy.
 *
 * OpenAI trả về cả model nhúng (embedding), đọc chính tả (whisper), đọc thành
 * tiếng (tts), vẽ ảnh (dall-e), kiểm duyệt (moderation)… Ném hết lên ô chọn
 * thì người dùng chọn phải một cái không trò chuyện được, và lỗi chỉ hiện ra
 * lúc gửi câu.
 *
 * NHƯNG KHÔNG GIẤU: hàm này chỉ XẾP model hợp cho trò chuyện lên trước và
 * đánh dấu, chứ không vứt cái nào đi. Màn hình cho xem cả danh sách đầy đủ.
 * Giấu bớt là tự quyết thay người dùng, mà danh sách model thì đổi liên tục —
 * hôm nay mình cho là không hợp, mai nó lại là cái chính.
 *
 * Đây là hàm thuần, không gọi mạng, nên kiểm được bằng bộ kiểm thường.
 */

export interface ModelThay {
  ma: string
  /**
   * Bên sở hữu model này: claude | openai | gemini.
   *
   * Phải đi kèm từng dòng chứ không để một biến chung, vì danh sách giờ gộp
   * model của MỌI bên đang có khoá. Chọn một model Gemini mà gửi sang OpenAI
   * thì nhận 404 "model không tồn tại", nghe như khoá hỏng.
   */
  nha: string
  /** Hợp để trò chuyện (chat) hay không, theo tên. */
  hopChat: boolean
  /** Lý do xếp nó ra khỏi nhóm trò chuyện, để màn hình nói rõ. */
  viec: string | null
  /** Giây epoch, nếu nhà cung cấp có trả. Dùng để xếp mới trước. */
  tao: number | null
}

/** Tên model KHÔNG dùng để trò chuyện, nhận theo mảnh tên. */
const KHONG_CHAT: { mau: RegExp; viec: string }[] = [
  { mau: /embedding/i, viec: 'nhúng văn bản' },
  { mau: /^whisper|transcribe/i, viec: 'chép lời nói' },
  { mau: /\btts\b|text-to-speech|^say-/i, viec: 'đọc thành tiếng' },
  { mau: /dall-e|^gpt-image/i, viec: 'vẽ ảnh' },
  { mau: /moderation/i, viec: 'kiểm duyệt nội dung' },
  { mau: /^sora/i, viec: 'dựng video' },
  { mau: /^omni-moderation/i, viec: 'kiểm duyệt nội dung' },
  { mau: /^davinci|^babbage|^curie|^ada(-|$)/i, viec: 'model cũ, nối tiếp văn bản' },
  { mau: /realtime|audio-preview/i, viec: 'thoại thời gian thực' },
  { mau: /^text-similarity|^text-search/i, viec: 'so khớp văn bản' },
  { mau: /codex|-search-|computer-use/i, viec: 'dùng công cụ riêng' },
]

export function xetModel(ma: string): { hopChat: boolean; viec: string | null } {
  for (const k of KHONG_CHAT) {
    if (k.mau.test(ma)) return { hopChat: false, viec: k.viec }
  }
  return { hopChat: true, viec: null }
}

/**
 * Đổi danh sách thô của nhà cung cấp thành danh sách dùng được.
 *
 * Nhận cả hai dạng: OpenAI trả {data:[{id,created}]}, Anthropic trả
 * {data:[{id,created_at}]}. Dạng lạ thì trả mảng rỗng chứ không ném lỗi —
 * một ô chọn trống còn hơn cả màn hình trắng.
 */
export function docDanhSachModel(tho: unknown): ModelThay[] {
  const d = (tho as { data?: unknown })?.data
  if (!Array.isArray(d)) return []
  const ra: ModelThay[] = []
  const daCo = new Set<string>()
  for (const m of d) {
    const ma = typeof m === 'string' ? m : (m as { id?: unknown })?.id
    if (typeof ma !== 'string' || !ma.trim()) continue
    // Khoá trùng tính theo BÊN + MÃ: hai nhà cung cấp hoàn toàn có thể có
    // model trùng tên, và bỏ mất một trong hai thì người dùng không chọn
    // được bên kia.
    const khoa = `${typeof (m as { ben?: unknown })?.ben === 'string'
      ? (m as { ben: string }).ben : ''}|${ma}`
    if (daCo.has(khoa)) continue
    daCo.add(khoa)
    const o = m as { created?: unknown; created_at?: unknown; ben?: unknown }
    let tao: number | null = null
    if (typeof o.created === 'number') tao = o.created
    else if (typeof o.created_at === 'string') {
      const t = Date.parse(o.created_at)
      tao = Number.isNaN(t) ? null : Math.floor(t / 1000)
    }
    // Bản agent cũ chưa gắn `ben` vào từng dòng; để rỗng thì hàm agent tự
    // dùng bên mặc định của nó, y như trước. Không đoán theo tên model.
    ra.push({ ma, nha: typeof o.ben === 'string' ? o.ben : '', tao, ...xetModel(ma) })
  }
  return xepModel(ra)
}

/** Model trò chuyện lên trước, rồi mới đến loại khác; trong nhóm thì mới trước. */
export function xepModel(ds: ModelThay[]): ModelThay[] {
  return [...ds].sort((a, b) => {
    // Gom theo bên trước, để ô chọn hiện từng cụm liền mạch thay vì model
    // của ba bên xen kẽ nhau.
    if (a.nha !== b.nha) return a.nha.localeCompare(b.nha)
    if (a.hopChat !== b.hopChat) return a.hopChat ? -1 : 1
    if (a.tao !== b.tao) return (b.tao ?? 0) - (a.tao ?? 0)
    return a.ma.localeCompare(b.ma)
  })
}

/** Lọc theo chữ người dùng gõ. Rỗng thì giữ nguyên. */
export function timModel(ds: ModelThay[], chu: string): ModelThay[] {
  const q = chu.trim().toLowerCase()
  if (!q) return ds
  // Tìm cả theo tên bên: gõ "gemini" phải ra mọi model của Gemini, kể cả
  // dòng nào không có chữ gemini trong tên.
  return ds.filter((m) => m.ma.toLowerCase().includes(q) || m.nha.toLowerCase().includes(q))
}

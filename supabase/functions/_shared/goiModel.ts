/**
 * Chỗ DUY NHẤT trong cả hệ thống gọi model AI.
 *
 * Vì sao gom về một tệp: người dùng đặt luật ngày 2026-12-25 — "mọi model AI
 * đều phải đọc qua skill". Luật ấy chỉ giữ được nếu không có đường nào gọi
 * model mà bỏ qua skill. Rải lời gọi ra nhiều hàm thì sớm muộn sẽ có một
 * đường quên, và nó hỏng lặng lẽ: model vẫn trả lời, chỉ là trả lời sai
 * chuẩn nghề mà không ai soi.
 *
 * Nên `chuan` là tham số BẮT BUỘC của goiModel. Quên là không biên dịch
 * được, chứ không phải chạy rồi mới biết. Đường nào thật sự không có skill
 * nào hợp thì truyền KHONG_CO_CHUAN và nói rõ lý do ngay tại chỗ gọi.
 *
 * Khoá API chỉ nằm trong secret của Supabase và không bao giờ rời máy chủ.
 */

import { LUOC_DO_YDINH, LOI_HE_THONG } from './yDinh.ts'
import { sangLuocDoGemini } from './luocDoGemini.ts'
import { goiAskChat, moiJSON } from './askChat.ts'
import { xepLoaiBenh } from './benhNhaCungCap.ts'

/**
 * Đánh dấu một lời gọi cố ý không kèm skill.
 *
 * Không phải để lách luật: nó hiện rõ trong mã, tìm được bằng grep, và chỗ
 * nào dùng thì phải ghi lý do ngay bên cạnh.
 */
export const KHONG_CO_CHUAN = Symbol('khong-co-chuan')

export interface ChuanChoModel {
  ma: string
  ten: string
  noi_dung: string
}

export interface KetQua {
  tho: unknown
  moHinh: string
  ton: { vao: number; ra: number }
  /**
   * Hạn mức OpenAI đọc từ header của chính lần gọi này.
   *
   * OpenAI không có đường nào hỏi "còn bao nhiêu hạn mức" mà không tốn một
   * lần gọi. Thứ duy nhất không tốn thêm gì là mấy header đi kèm lần gọi vừa
   * rồi. Tài liệu ghi "Responses CAN include", nên thiếu là bình thường.
   *
   * Gửi về client để client ghi vào bảng dưới quyền của chính người dùng —
   * hàm này không ghi bảng nào, RLS vẫn là lớp chặn thật.
   */
  hanMuc?: Record<string, string>
}

/** Đúng sáu header hạn mức, không ôm cả gói header về client. */
const TEN_HAN_MUC = [
  'x-ratelimit-limit-requests', 'x-ratelimit-remaining-requests',
  'x-ratelimit-reset-requests', 'x-ratelimit-limit-tokens',
  'x-ratelimit-remaining-tokens', 'x-ratelimit-reset-tokens',
] as const

function nhatHanMuc(h: Headers): Record<string, string> | undefined {
  const o: Record<string, string> = {}
  for (const t of TEN_HAN_MUC) {
    const v = h.get(t)
    if (v !== null) o[t] = v
  }
  return Object.keys(o).length ? o : undefined
}

/* ---------------------------------------- dịch vụ chat của công ty */

/**
 * Hỏi dịch vụ chat trên Railway (ASK_CHAT_URL).
 *
 * Khác Claude và OpenAI ở một điểm quan trọng: dịch vụ này KHÔNG có structured
 * output, nên không ép được hình dạng JSON ở phía máy chủ. Phải xin JSON bằng
 * lời rồi tự moi ra và tự kiểm. Client vẫn chạy kiemYDinh lần nữa, nên một câu
 * trả lời sai hình dạng chỉ thành "không hiểu", không thành dữ liệu rác.
 */
async function hoiAskChat(
  goc: string, matKhau: string, cau: string, nhacNho: string,
): Promise<KetQua> {
  const doi =
    LOI_HE_THONG +
    '\n\nTRẢ LỜI BẰNG ĐÚNG MỘT KHỐI JSON, không viết gì trước hay sau nó, ' +
    'không bọc trong dấu nháy ba. Khuôn:\n' +
    JSON.stringify(LUOC_DO_YDINH)

  const kq = await goiAskChat(
    { goc, matKhau },
    [{ role: 'user', content: doi + '\n\n' + nhacNho + cau }],
  )
  return {
    tho: moiJSON(kq.chu),
    moHinh: 'ask-chat',
    // Dịch vụ không báo token, nên để 0 chứ không đoán.
    ton: { vao: 0, ra: 0 },
  }
}

/* --------------------------------------------------- Liệt kê model */

/**
 * Hỏi nhà cung cấp xem khoá này thấy những model nào.
 *
 * Trả NGUYÊN danh sách, không lọc. App lọc, vì app mới biết nó cần model để
 * trò chuyện hay để làm gì khác — và danh sách model đổi liên tục, lọc cứng
 * ở đây là mai lại thiếu.
 *
 * Khoá KHÔNG bao giờ nằm trong thứ trả về.
 */
/**
 * Liệt kê model của MỌI bên đang có khoá, không chỉ bên đang được chọn.
 *
 * Vì sao gộp: trước đây hàm này chỉ hỏi một bên — bên mà thứ tự ưu tiên
 * chọn ra. Đặt cả khoá OpenAI lẫn khoá Gemini thì ô chọn chỉ hiện model
 * OpenAI, và trong giao diện không có cách nào thấy model Gemini. Người
 * dùng tưởng khoá Gemini chưa ăn, trong khi nó vẫn nằm đó.
 *
 * Mỗi dòng mang theo `ben` của chính nó, nên chọn một model Gemini là câu
 * sau đi thẳng sang Gemini — khỏi phải đổi biến môi trường rồi deploy lại.
 *
 * Một bên hỏng KHÔNG được làm hỏng cả danh sách: lỗi của bên nào ghi riêng
 * vào loi_ben, các bên còn lại vẫn hiện bình thường. Khoá Gemini hết hạn mà
 * làm mất luôn danh sách OpenAI thì rất khó đoán ra nguyên nhân.
 */

interface DongModel { id: string; ben: string; created?: number }

async function modelClaude(khoa: string): Promise<DongModel[]> {
  const r = await fetch('https://api.anthropic.com/v1/models?limit=100', {
    headers: { 'x-api-key': khoa, 'anthropic-version': '2023-06-01' },
  })
  const chu = await r.text()
  if (!r.ok) throw new Error(`Anthropic trả ${r.status}: ${chu.slice(0, 300)}`)
  const d = JSON.parse(chu) as { data?: { id?: string }[] }
  return (d.data ?? []).filter((m) => m.id).map((m) => ({ id: m.id!, ben: 'claude' }))
}

async function modelOpenAI(khoa: string): Promise<DongModel[]> {
  const diaChi = Deno.env.get('OPENAI_BASE_URL') ?? 'https://api.openai.com'
  const r = await fetch(`${diaChi}/v1/models`, { headers: { authorization: `Bearer ${khoa}` } })
  const chu = await r.text()
  if (!r.ok) throw new Error(`OpenAI trả ${r.status}: ${chu.slice(0, 300)}`)
  const d = JSON.parse(chu) as { data?: { id?: string; created?: number }[] }
  return (d.data ?? []).filter((m) => m.id)
    .map((m) => ({ id: m.id!, ben: 'openai', created: m.created }))
}

async function modelGemini(khoa: string): Promise<DongModel[]> {
  // Google trả {models:[{name:'models/gemini-...'}]}. Đổi về cùng hình dạng
  // như hai bên kia, để phía app chỉ phải đọc một kiểu.
  const r = await fetch(`${gocGemini()}/v1beta/models?pageSize=200`, {
    headers: { 'x-goog-api-key': khoa },
  })
  const chu = await r.text()
  if (!r.ok) throw new Error(`Gemini trả ${r.status}: ${chu.slice(0, 300)}`)
  const d = JSON.parse(chu) as {
    models?: { name?: string; supportedGenerationMethods?: string[] }[]
  }
  return (d.models ?? [])
    // Chỉ model sinh nội dung mới dùng được ở đây; danh sách còn có model
    // nhúng vector, gọi vào là 404 khó hiểu.
    .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
    .map((m) => ({ id: (m.name ?? '').replace(/^models\//, ''), ben: 'gemini' }))
    .filter((m) => m.id)
}

/** Model mặc định của từng bên, để ô chọn ghi chú bên cạnh. */
export function macDinhCuaBen(ben: string): string {
  if (ben === 'claude') return Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-opus-5-6'
  if (ben === 'gemini') return Deno.env.get('GEMINI_MODEL') ?? MAC_DINH_GEMINI
  return Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o-mini'
}

export async function lietKeModel(
  ben: string, kClaude?: string, kOpenAI?: string, kGemini?: string,
): Promise<Record<string, unknown>> {
  const viec: { ben: string; chay: () => Promise<DongModel[]> }[] = []
  if (kClaude) viec.push({ ben: 'claude', chay: () => modelClaude(kClaude) })
  if (kOpenAI) viec.push({ ben: 'openai', chay: () => modelOpenAI(kOpenAI) })
  if (kGemini) viec.push({ ben: 'gemini', chay: () => modelGemini(kGemini) })

  if (!viec.length) {
    return {
      ben, khong_liet_ke_duoc: true, data: [], ben_co: [], mac_dinh_ben: {},
      ly_do: ben === 'ask_chat'
        ? 'Cổng ASK chat không có đường liệt kê model. Model do chính cổng đó chọn.'
        : 'Chưa cấu hình khoá API nào nên không có bên nào để hỏi.',
    }
  }

  // Hỏi song song: ba lần gọi mạng nối đuôi nhau làm ô chọn mở rất chậm.
  const ketQua = await Promise.allSettled(viec.map((v) => v.chay()))

  const data: DongModel[] = []
  const loiBen: Record<string, string> = {}
  const benCo: string[] = []
  const macDinhBen: Record<string, string> = {}

  ketQua.forEach((kq, i) => {
    const b = viec[i].ben
    macDinhBen[b] = macDinhCuaBen(b)
    if (kq.status === 'fulfilled') { benCo.push(b); data.push(...kq.value) }
    else {
      const m = kq.reason instanceof Error ? kq.reason.message : String(kq.reason)
      loiBen[b] = xepLoaiBenh(m, b).cau
    }
  })

  return {
    ben,
    mac_dinh: macDinhCuaBen(ben),
    mac_dinh_ben: macDinhBen,
    ben_co: benCo,
    data,
    ...(Object.keys(loiBen).length ? { loi_ben: loiBen } : {}),
    ...(data.length
      ? {}
      : { khong_liet_ke_duoc: true, ly_do: 'Không bên nào trả về model nào.' }),
  }
}

/* ------------------------------------------------------------- Claude */

async function hoiClaude(
  khoa: string, cau: string, nhacNho: string, ep = '',
): Promise<KetQua> {
  const moHinh = ep || Deno.env.get('ANTHROPIC_MODEL') || 'claude-opus-5-6'
  // Đọc ANTHROPIC_BASE_URL như OPENAI_BASE_URL và GEMINI_BASE_URL. Trước đây
  // chỗ này ghi cứng, nên bộ kiểm nào đi qua đường Claude là GỌI RA MẠNG
  // THẬT — tốn tiền, và hỏng khi máy chạy kiểm không có mạng.
  const goc = (Deno.env.get('ANTHROPIC_BASE_URL') ?? 'https://api.anthropic.com')
    .replace(/\/+$/, '')
  const r = await fetch(`${goc}/v1/messages`, {
    method: 'POST',
    headers: {
      'x-api-key': khoa,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: moHinh,
      max_tokens: 4000,
      // Hiểu một câu giao việc không cần suy nghĩ sâu; để medium cho rẻ và nhanh.
      output_config: {
        effort: 'medium',
        format: { type: 'json_schema', schema: LUOC_DO_YDINH },
      },
      system: [{ type: 'text', text: LOI_HE_THONG, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: nhacNho + cau }],
    }),
  })

  if (!r.ok) throw new Error(`Claude trả ${r.status}: ${(await r.text()).slice(0, 300)}`)
  const d = await r.json()

  // Claude có thể dừng vì từ chối hoặc vì không khớp được lược đồ. Cả hai
  // trường hợp đều KHÔNG được coi là hiểu thành công.
  if (d.stop_reason === 'refusal') throw new Error('TU_CHOI')
  if (d.stop_reason === 'schema_enforcement_failed') throw new Error('KHONG_KHOP_LUOC_DO')
  if (d.stop_reason !== 'end_turn') throw new Error(`Dừng bất thường: ${d.stop_reason}`)

  const khoi = (d.content ?? []).find((b: { type: string }) => b.type === 'text')
  if (!khoi) throw new Error('RONG')
  return {
    tho: JSON.parse(khoi.text),
    moHinh: d.model,
    ton: { vao: d.usage?.input_tokens ?? 0, ra: d.usage?.output_tokens ?? 0 },
  }
}

/* ------------------------------------------------------------- Gemini */

// Đọc được từ biến môi trường như OPENAI_BASE_URL, để trỏ sang cổng trung
// gian của công ty — và để bộ kiểm chạy được với một Gemini giả, khỏi đốt
// credit mỗi lần đổi mã.
const gocGemini = () =>
  (Deno.env.get('GEMINI_BASE_URL') ?? 'https://generativelanguage.googleapis.com')
    .replace(/\/+$/, '')
const MAC_DINH_GEMINI = 'gemini-2.5-flash'

async function hoiGemini(
  khoa: string, cau: string, nhacNho: string, ep = '',
): Promise<KetQua> {
  const moHinh = ep || Deno.env.get('GEMINI_MODEL') || MAC_DINH_GEMINI
  // Khoá đi ở HEADER, không phải ?key= trên URL: tham số truy vấn lọt vào
  // log của mọi chặng trung gian, header thì không.
  const r = await fetch(
    `${gocGemini()}/v1beta/models/${encodeURIComponent(moHinh)}:generateContent`,
    {
      method: 'POST',
      headers: { 'x-goog-api-key': khoa, 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: LOI_HE_THONG }] },
        contents: [{ role: 'user', parts: [{ text: nhacNho + cau }] }],
        generationConfig: {
          // Hai thứ này đi đôi. Chỉ đặt responseSchema mà quên mimeType thì
          // Gemini trả văn xuôi lẫn ```json, JSON.parse hỏng ngay.
          responseMimeType: 'application/json',
          responseSchema: sangLuocDoGemini(LUOC_DO_YDINH),
          temperature: 0,
          // 4000 là QUÁ ÍT, và đây là lỗi đã cắn thật.
          //
          // Gemini 2.5 là model có suy nghĩ, và token suy nghĩ TÍNH VÀO
          // maxOutputTokens. Đính kèm một tệp 60.000 ký tự thì nó nghĩ hết
          // sạch 4000 token trước khi viết được chữ nào, rồi trả về
          // finishReason MAX_TOKENS với parts RỖNG. Nhìn từ ngoài giống hệt
          // "gọi không được", trong khi thật ra gọi được và đã trả tiền.
          //
          // 16000 đủ cho một lô vài chục việc, vẫn là trần thật để một câu
          // hỏng không ngốn cả nghìn token. Hai bên kia không có token suy
          // nghĩ nên 4000 của họ vẫn đủ.
          maxOutputTokens: 16000,
        },
      }),
    },
  )

  if (!r.ok) throw new Error(`Gemini trả ${r.status}: ${(await r.text()).slice(0, 300)}`)
  const d = await r.json()

  // Gemini chặn Ở ĐẦU VÀO thì không có candidates nào cả, chỉ có
  // promptFeedback. Không bắt riêng thì nó rơi xuống "Không có nội dung" và
  // người dùng tưởng mạng hỏng.
  if (d.promptFeedback?.blockReason) throw new Error('TU_CHOI')

  const c = d.candidates?.[0]
  if (!c) throw new Error('RONG')
  if (c.finishReason === 'SAFETY' || c.finishReason === 'PROHIBITED_CONTENT') {
    throw new Error('TU_CHOI')
  }
  // Mã riêng, không phải câu tiếng Việt: câu tiếng Việt rơi xuống bộ xếp
  // loại bệnh, không khớp mẫu nào, rồi hoá thành "Thử lại sau" — đúng thứ
  // làm lỗi này không chẩn đoán được suốt mấy hôm.
  if (c.finishReason === 'MAX_TOKENS') throw new Error('CAT_GIUA_CHUNG')

  const chu = (c.content?.parts ?? [])
    .map((x: { text?: string }) => x.text ?? '').join('')
  if (!chu.trim()) throw new Error('RONG')

  let tho: unknown
  try {
    tho = JSON.parse(chu)
  } catch {
    // Lược đồ sai khuôn là lý do hay gặp nhất ở đây, và nó im lặng: Gemini
    // vẫn trả 200, chỉ là trả chữ chứ không phải JSON.
    throw new Error('KHONG_KHOP_LUOC_DO')
  }

  return {
    tho,
    moHinh: d.modelVersion ?? moHinh,
    ton: {
      vao: d.usageMetadata?.promptTokenCount ?? 0,
      ra: d.usageMetadata?.candidatesTokenCount ?? 0,
    },
  }
}

/* ------------------------------------------------------------- OpenAI */

async function hoiOpenAI(
  khoa: string, cau: string, nhacNho: string, ep = '',
): Promise<KetQua> {
  const moHinh = ep || Deno.env.get('OPENAI_MODEL') || 'gpt-4o-mini'
  // Đọc OPENAI_BASE_URL như hàm lam-viec vẫn làm. Trước đây chỗ này ghi cứng
  // api.openai.com, nên ai dùng Azure OpenAI hay một cổng trung gian của công
  // ty thì đặt biến xong vẫn không đổi gì — mà cũng không có lỗi nào báo.
  const diaChi = Deno.env.get('OPENAI_BASE_URL') ?? 'https://api.openai.com'
  const r = await fetch(`${diaChi}/v1/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${khoa}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: moHinh,
      messages: [
        { role: 'system', content: LOI_HE_THONG },
        { role: 'user', content: nhacNho + cau },
      ],
      // strict: true buộc kết quả đúng lược đồ. Lược đồ đã có
      // additionalProperties: false và required đủ mọi trường nên hợp lệ.
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'y_dinh', strict: true, schema: LUOC_DO_YDINH },
      },
    }),
  })

  if (!r.ok) throw new Error(`OpenAI trả ${r.status}: ${(await r.text()).slice(0, 300)}`)
  const d = await r.json()
  const tn = d.choices?.[0]?.message
  if (tn?.refusal) throw new Error('TU_CHOI')
  if (d.choices?.[0]?.finish_reason === 'length') throw new Error('Trả lời bị cắt giữa chừng.')
  if (!tn?.content) throw new Error('RONG')
  return {
    tho: JSON.parse(tn.content),
    moHinh: d.model ?? moHinh,
    ton: { vao: d.usage?.prompt_tokens ?? 0, ra: d.usage?.completion_tokens ?? 0 },
    hanMuc: nhatHanMuc(r.headers),
  }
}


/* ----------------------------------------------------------- cửa vào */

export interface ThamSoGoi {
  /** claude | openai | gemini | ask_chat */
  ben: string
  cau: string
  /** Ngày hôm nay và bối cảnh, đã dựng sẵn thành chữ. */
  nhacNho: string
  /**
   * Skill mà model PHẢI đọc trước khi trả lời. Bắt buộc — xem đầu tệp.
   * Truyền mảng rỗng nghĩa là "có tra kho nhưng kho không có skill nào hợp",
   * khác hẳn KHONG_CO_CHUAN nghĩa là "đường này cố ý không tra".
   */
  chuan: ChuanChoModel[] | typeof KHONG_CO_CHUAN
  moHinh?: string
  khoa: { claude?: string; openai?: string; gemini?: string }
  chat?: { goc: string; matKhau: string }
}

/** Dựng khối tiêu chí đặt TRƯỚC câu của người dùng. */
export function ghepChuan(ds: ChuanChoModel[]): string {
  if (!ds.length) return ''
  return (
    'TIÊU CHÍ BẮT BUỘC — đọc hết trước khi trả lời, và làm đúng theo:\n\n' +
    ds.map((c) => `### ${c.ten} (${c.ma})\n${c.noi_dung}`).join('\n\n') +
    '\n\n--- hết tiêu chí ---\n\n'
  )
}

/**
 * Gọi model. Luôn đặt tiêu chí của skill TRƯỚC câu của người dùng.
 *
 * Thứ tự ấy có lý do: đặt sau thì model đã đọc xong yêu cầu rồi mới gặp
 * tiêu chí, và nó có xu hướng trả lời theo yêu cầu, lấy tiêu chí làm tham
 * khảo. Đặt trước thì tiêu chí là khung, yêu cầu là nội dung đổ vào khung.
 */
export async function goiModel(t: ThamSoGoi): Promise<KetQua> {
  const khoiChuan = t.chuan === KHONG_CO_CHUAN ? '' : ghepChuan(t.chuan)
  const nhac = khoiChuan + t.nhacNho

  if (t.ben === 'ask_chat') {
    if (!t.chat) throw new Error('Thiếu cấu hình dịch vụ chat.')
    return await hoiAskChat(t.chat.goc, t.chat.matKhau, t.cau, nhac)
  }
  if (t.ben === 'claude') return await hoiClaude(t.khoa.claude ?? '', t.cau, nhac, t.moHinh ?? '')
  if (t.ben === 'gemini') return await hoiGemini(t.khoa.gemini ?? '', t.cau, nhac, t.moHinh ?? '')
  return await hoiOpenAI(t.khoa.openai ?? '', t.cau, nhac, t.moHinh ?? '')
}

/** Mã skill đã dùng, để ghi lại — luật buộc phải nói ra đã dùng skill nào. */
export function maChuanDaDung(chuan: ChuanChoModel[] | typeof KHONG_CO_CHUAN): string[] {
  return chuan === KHONG_CO_CHUAN ? [] : chuan.map((c) => c.ma)
}

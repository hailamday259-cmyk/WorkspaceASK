/**
 * Edge Function: dịch câu tiếng Việt thành ý định có cấu trúc.
 *
 * CHỖ DUY NHẤT ĐỂ CHÈN API KEY LÀ SECRET CỦA SUPABASE, KHÔNG PHẢI FILE NÀO:
 *
 *   supabase secrets set ANTHROPIC_API_KEY=...     (dùng Claude)
 *   supabase secrets set OPENAI_API_KEY=...        (dùng OpenAI)
 *
 * hoặc chạy ./supabase/dat-khoa.sh để nhập khoá mà không hiện lên màn hình.
 *
 * Khoá API là bí mật. Mọi thứ trong bundle trình duyệt đều đọc được — ai mở
 * DevTools cũng lấy được khoá rồi tiêu tiền của công ty. Khoá chỉ nằm ở đây,
 * trong secret của Supabase, và không bao giờ gửi về client. ĐỪNG đặt nó vào
 * .env, .env.local, VITE_*, hay bất kỳ file nào trong src/.
 *
 * Hàm này CHỈ hiểu câu. Nó không đọc, không ghi bảng nào, không xếp lịch,
 * không duyệt gì. Việc xếp và ghi do client làm dưới quyền của chính người
 * dùng, nên RLS vẫn là lớp chặn thật.
 */

import { LUOC_DO_YDINH, LOI_HE_THONG } from '../_shared/yDinh.ts'
import { sangLuocDoGemini } from '../_shared/luocDoGemini.ts'
import { xepLoaiBenh } from '../_shared/benhNhaCungCap.ts'
import { GIOI_HAN_CAU } from '../_shared/gioiHan.ts'
import { goiAskChat, moiJSON } from '../_shared/askChat.ts'

import { CORS, traLoiPreflight } from '../_shared/cors.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })

interface KetQua {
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
async function lietKeModel(
  ben: string, kClaude?: string, kOpenAI?: string, kGemini?: string,
): Promise<Record<string, unknown>> {
  if (ben === 'ask_chat') {
    return {
      ben, khong_liet_ke_duoc: true,
      ly_do: 'Cổng ASK chat không có đường liệt kê model. Model do chính cổng đó chọn.',
      data: [],
    }
  }

  if (ben === 'claude') {
    const r = await fetch('https://api.anthropic.com/v1/models?limit=100', {
      headers: { 'x-api-key': kClaude ?? '', 'anthropic-version': '2023-06-01' },
    })
    const chu = await r.text()
    if (!r.ok) throw new Error(`Anthropic trả ${r.status}: ${chu.slice(0, 300)}`)
    return {
      ben, mac_dinh: Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-opus-5-6',
      ...JSON.parse(chu),
    }
  }

  if (ben === 'gemini') {
    // Google trả {models:[{name:'models/gemini-...', ...}]}. Đổi về cùng
    // hình dạng {data:[{id}]} như hai bên kia, để phía app chỉ đọc một kiểu.
    const r = await fetch(`${gocGemini()}/v1beta/models?pageSize=200`, {
      headers: { 'x-goog-api-key': kGemini ?? '' },
    })
    const chu = await r.text()
    if (!r.ok) throw new Error(`Gemini trả ${r.status}: ${chu.slice(0, 300)}`)
    const d = JSON.parse(chu) as { models?: { name?: string; supportedGenerationMethods?: string[] }[] }
    return {
      ben, mac_dinh: Deno.env.get('GEMINI_MODEL') ?? MAC_DINH_GEMINI,
      data: (d.models ?? [])
        // Chỉ model sinh nội dung mới dùng được ở đây; danh sách còn có
        // model nhúng vector, gọi vào là 404 khó hiểu.
        .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
        .map((m) => ({ id: (m.name ?? '').replace(/^models\//, '') }))
        .filter((m) => m.id),
    }
  }

  const diaChi = Deno.env.get('OPENAI_BASE_URL') ?? 'https://api.openai.com'
  const r = await fetch(`${diaChi}/v1/models`, {
    headers: { authorization: `Bearer ${kOpenAI ?? ''}` },
  })
  const chu = await r.text()
  if (!r.ok) throw new Error(`OpenAI trả ${r.status}: ${chu.slice(0, 300)}`)
  return {
    ben, mac_dinh: Deno.env.get('OPENAI_MODEL') ?? 'gpt-4o-mini',
    ...JSON.parse(chu),
  }
}

/* ------------------------------------------------------------- Claude */

async function hoiClaude(
  khoa: string, cau: string, nhacNho: string, ep = '',
): Promise<KetQua> {
  const moHinh = ep || Deno.env.get('ANTHROPIC_MODEL') || 'claude-opus-5-6'
  const r = await fetch('https://api.anthropic.com/v1/messages', {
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
  if (!khoi) throw new Error('Không có nội dung trả về.')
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
          maxOutputTokens: 4000,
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
  if (!c) throw new Error('Không có nội dung trả về.')
  if (c.finishReason === 'SAFETY' || c.finishReason === 'PROHIBITED_CONTENT') {
    throw new Error('TU_CHOI')
  }
  if (c.finishReason === 'MAX_TOKENS') throw new Error('Trả lời bị cắt giữa chừng.')

  const chu = (c.content?.parts ?? [])
    .map((x: { text?: string }) => x.text ?? '').join('')
  if (!chu.trim()) throw new Error('Không có nội dung trả về.')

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
  if (!tn?.content) throw new Error('Không có nội dung trả về.')
  return {
    tho: JSON.parse(tn.content),
    moHinh: d.model ?? moHinh,
    ton: { vao: d.usage?.prompt_tokens ?? 0, ra: d.usage?.completion_tokens ?? 0 },
    hanMuc: nhatHanMuc(r.headers),
  }
}

/* --------------------------------------------------------------- vào */

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return traLoiPreflight(req)
  if (req.method !== 'POST') return json({ loi: 'Chỉ nhận POST.' }, 405)

  // Chỉ người đã đăng nhập mới gọi được — nếu không, ai cũng đốt được credit.
  // Supabase đã kiểm chữ ký JWT trước khi vào đây; ở đây chỉ cần chắc là có.
  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.toLowerCase().startsWith('bearer ')) {
    return json({ loi: 'Thiếu phiên đăng nhập.' }, 401)
  }

  // Ưu tiên khoá nào có. Đặt NHA_CUNG_CAP=openai|claude để ép một bên khi có cả hai.
  const ep = (Deno.env.get('NHA_CUNG_CAP') ?? '').toLowerCase()
  const kClaude = Deno.env.get('ANTHROPIC_API_KEY')
  const kOpenAI = Deno.env.get('OPENAI_API_KEY')
  const kGemini = Deno.env.get('GEMINI_API_KEY')
  const gocChat = Deno.env.get('ASK_CHAT_URL')
  const mkChat = Deno.env.get('ASK_CHAT_MAT_KHAU')
  const coChat = !!(gocChat && mkChat)
  const ben =
    ep === 'ask_chat' ? (coChat ? 'ask_chat' : null)
    : ep === 'openai' ? (kOpenAI ? 'openai' : null)
    : ep === 'claude' ? (kClaude ? 'claude' : null)
    : ep === 'gemini' ? (kGemini ? 'gemini' : null)
    : kClaude ? 'claude' : kOpenAI ? 'openai'
      : kGemini ? 'gemini' : coChat ? 'ask_chat' : null

  if (!ben) {
    // Nói thật là chưa cấu hình, để client lui về parser luật, chứ không giả vờ.
    return json(
      {
        loi: 'Chưa cấu hình khoá API.',
        chua_cau_hinh: true,
        cach_lam:
          'supabase secrets set ANTHROPIC_API_KEY=... (hoặc OPENAI_API_KEY=..., ' +
          'GEMINI_API_KEY=..., hoặc ASK_CHAT_URL=... kèm ASK_CHAT_MAT_KHAU=...)',
      },
      503,
    )
  }

  let cau = '', homNay = '', boiCanh: unknown = null
  let lietKe = false, moHinhChon = ''
  try {
    const b = await req.json()
    cau = typeof b.cau === 'string' ? b.cau.trim() : ''
    homNay = typeof b.hom_nay === 'string' ? b.hom_nay : ''
    boiCanh = b.boi_canh ?? null
    lietKe = b.liet_ke_model === true
    moHinhChon = typeof b.mo_hinh === 'string' ? b.mo_hinh.trim() : ''
  } catch {
    return json({ loi: 'Thân yêu cầu không phải JSON hợp lệ.' }, 400)
  }

  // Liệt kê model mà CHÍNH khoá đang gán vào app nhìn thấy. Trình duyệt không
  // giữ khoá, nên chỉ hàm này hỏi nhà cung cấp được. Trả về nguyên danh sách,
  // không lọc ở đây: phía app mới biết nó đang cần model để làm gì.
  if (lietKe) {
    try {
      return json(await lietKeModel(ben, kClaude, kOpenAI, kGemini))
    } catch (e) {
      return json({ loi: e instanceof Error ? e.message : String(e) }, 502)
    }
  }

  // Tên model dài bất thường thì chặn ngay, đừng chuyển tiếp cho nhà cung cấp.
  if (moHinhChon.length > 200) {
    return json({ loi: 'Tên model quá dài.' }, 400)
  }

  if (!cau) return json({ loi: 'Thiếu câu cần hiểu.' }, 400)
  // Trần chống dán nhầm cả tệp lớn vào ô chat. Xem _shared/gioiHan.ts: bản cũ
  // để 2000, chặn luôn cả câu có tệp đính kèm hợp lệ.
  if (cau.length > GIOI_HAN_CAU) {
    const ngan = Math.round(GIOI_HAN_CAU / 1000)
    return json({ loi: `Câu dài ${cau.length.toLocaleString('vi-VN')} ký tự, quá `
      + `${ngan}.000. Cắt bớt, hoặc lưu phần dài thành tệp .txt/.csv rồi đính kèm — `
      + 'tệp đính kèm có đường đọc riêng, không bị trần này.' }, 400)
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(homNay)) {
    return json({ loi: 'Thiếu hom_nay dạng YYYY-MM-DD.' }, 400)
  }

  const nhacNho =
    `Hôm nay là ${homNay}.\n` +
    (boiCanh ? `Bối cảnh: ${JSON.stringify(boiCanh)}\n` : '') +
    `Câu của người dùng: `

  try {
    const kq =
      ben === 'ask_chat'
        ? await hoiAskChat(gocChat!, mkChat!, cau, nhacNho)
        : ben === 'claude'
          ? await hoiClaude(kClaude!, cau, nhacNho, moHinhChon)
          : ben === 'gemini'
            ? await hoiGemini(kGemini!, cau, nhacNho, moHinhChon)
            : await hoiOpenAI(kOpenAI!, cau, nhacNho, moHinhChon)

    const d = kq.tho as { tom_tat?: unknown; y_dinh?: unknown }
    return json({
      tom_tat: typeof d.tom_tat === 'string' ? d.tom_tat : '',
      // Client còn kiểm lại bằng kiemYDinh trước khi dùng — lược đồ bảo đảm
      // hình dạng, không bảo đảm nội dung hợp lý.
      y_dinh: Array.isArray(d.y_dinh) ? d.y_dinh : [],
      ben,
      mo_hinh: kq.moHinh,
      ton: kq.ton,
      han_muc: kq.hanMuc,
    })
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    if (m === 'TU_CHOI') return json({ loi: 'Yêu cầu bị từ chối vì lý do an toàn.' }, 422)
    if (m === 'KHONG_KHOP_LUOC_DO') {
      return json({ loi: 'Không dựng được kết quả đúng khuôn. Thử nói lại ngắn hơn.' }, 422)
    }
    // Không ném nguyên văn lỗi của nhà cung cấp về client: nó có thể lộ cấu
    // hình, có khi lộ cả một phần khoá. Nhưng trả đúng một câu "Thử lại sau"
    // cho MỌI lỗi thì khoá sai cũng chỉ hiện ra như thế — người dùng ngồi thử
    // đến sang năm vẫn sai mà không ai nói cho biết. Nên nói đúng LOẠI bệnh,
    // không kèm chữ nào của nhà cung cấp.
    console.error(`Lỗi gọi ${ben}:`, m)
    const benh = xepLoaiBenh(m, ben)
    return json({ loi: benh.cau }, benh.ma)
  }
})

/**
 * Edge Function: dịch câu tiếng Việt thành ý định có cấu trúc, bằng Claude.
 *
 * VÌ SAO Ở ĐÂY MÀ KHÔNG GỌI THẲNG TỪ TRÌNH DUYỆT:
 * khoá API Anthropic là bí mật. Mọi thứ trong bundle trình duyệt đều đọc
 * được — ai mở DevTools cũng lấy được khoá rồi tiêu tiền của công ty. Khoá
 * chỉ nằm ở đây, trong secret của Supabase, và không bao giờ gửi về client.
 *
 * Hàm này CHỈ hiểu câu. Nó không đọc, không ghi bảng nào, không xếp lịch,
 * không duyệt gì. Việc xếp và ghi do client làm dưới quyền của chính người
 * dùng, nên RLS vẫn là lớp chặn thật.
 *
 * Triển khai:
 *   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
 *   supabase functions deploy agent
 */

import Anthropic from 'npm:@anthropic-ai/sdk@^0.70.0'
import { LUOC_DO_YDINH, LOI_HE_THONG } from '../_shared/yDinh.ts'

const MODEL = Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-opus-5-6'

const CORS = {
  'Access-Control-Allow-Origin': Deno.env.get('CORS_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return json({ loi: 'Chỉ nhận POST.' }, 405)

  // Chỉ người đã đăng nhập mới gọi được — nếu không, ai cũng đốt được credit.
  // Supabase đã kiểm chữ ký JWT trước khi vào đây; ở đây chỉ cần chắc là có.
  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.toLowerCase().startsWith('bearer ')) {
    return json({ loi: 'Thiếu phiên đăng nhập.' }, 401)
  }

  const khoa = Deno.env.get('ANTHROPIC_API_KEY')
  if (!khoa) {
    // Nói thật là chưa cấu hình, để client lui về parser luật, chứ không giả vờ.
    return json({ loi: 'Chưa cấu hình ANTHROPIC_API_KEY.', chua_cau_hinh: true }, 503)
  }

  let cau = '', homNay = '', boiCanh: unknown = null
  try {
    const b = await req.json()
    cau = typeof b.cau === 'string' ? b.cau.trim() : ''
    homNay = typeof b.hom_nay === 'string' ? b.hom_nay : ''
    boiCanh = b.boi_canh ?? null
  } catch {
    return json({ loi: 'Thân yêu cầu không phải JSON hợp lệ.' }, 400)
  }

  if (!cau) return json({ loi: 'Thiếu câu cần hiểu.' }, 400)
  // Chặn câu dài bất thường: không ai giao việc bằng 20 nghìn ký tự, nhưng
  // dán nhầm cả file vào thì tốn tiền thật.
  if (cau.length > 2000) return json({ loi: 'Câu dài quá 2000 ký tự.' }, 400)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(homNay)) {
    return json({ loi: 'Thiếu hom_nay dạng YYYY-MM-DD.' }, 400)
  }

  const client = new Anthropic({ apiKey: khoa })

  try {
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // Hiểu một câu giao việc không cần suy nghĩ sâu; để medium cho rẻ và nhanh.
      output_config: {
        effort: 'medium',
        format: { type: 'json_schema', schema: LUOC_DO_YDINH },
      },
      system: [
        {
          type: 'text',
          text: LOI_HE_THONG,
          // Lời hệ thống không đổi giữa các lượt nên cache được; phần thay đổi
          // (ngày, bối cảnh, câu) nằm sau điểm cache.
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: [
        {
          role: 'user',
          content:
            `Hôm nay là ${homNay}.\n` +
            (boiCanh ? `Bối cảnh: ${JSON.stringify(boiCanh)}\n` : '') +
            `Câu của người dùng: ${cau}`,
        },
      ],
    })

    // Claude có thể dừng vì từ chối hoặc vì không khớp được lược đồ. Cả hai
    // trường hợp đều KHÔNG được coi là hiểu thành công.
    if (res.stop_reason === 'refusal') {
      return json({ loi: 'Yêu cầu bị từ chối vì lý do an toàn.', tu_choi: true }, 422)
    }
    if (res.stop_reason === 'schema_enforcement_failed') {
      return json({ loi: 'Không dựng được kết quả đúng khuôn. Thử nói lại ngắn hơn.' }, 422)
    }
    if (res.stop_reason !== 'end_turn') {
      return json({ loi: `Trả lời không dùng được (${res.stop_reason}).` }, 422)
    }

    const khoi = res.content.find((b) => b.type === 'text')
    if (!khoi || khoi.type !== 'text') {
      return json({ loi: 'Claude không trả về nội dung.' }, 422)
    }

    let doc: unknown
    try {
      doc = JSON.parse(khoi.text)
    } catch {
      return json({ loi: 'Kết quả không phải JSON.' }, 422)
    }

    const d = doc as { tom_tat?: unknown; y_dinh?: unknown }
    return json({
      tom_tat: typeof d.tom_tat === 'string' ? d.tom_tat : '',
      // Client còn kiểm lại bằng kiemYDinh trước khi dùng — lược đồ bảo đảm
      // hình dạng, không bảo đảm nội dung hợp lý.
      y_dinh: Array.isArray(d.y_dinh) ? d.y_dinh : [],
      mo_hinh: res.model,
      ton: {
        vao: res.usage.input_tokens,
        ra: res.usage.output_tokens,
        doc_cache: res.usage.cache_read_input_tokens ?? 0,
      },
    })
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    console.error('Lỗi gọi Claude:', m)
    // Không ném nguyên văn lỗi của nhà cung cấp về client: nó có thể lộ
    // thông tin cấu hình. Log ở server, trả câu chung ra ngoài.
    const trangThai =
      e instanceof Anthropic.RateLimitError ? 429
      : e instanceof Anthropic.AuthenticationError ? 502
      : 502
    return json({ loi: 'Không gọi được dịch vụ hiểu câu. Thử lại sau.' }, trangThai)
  }
})

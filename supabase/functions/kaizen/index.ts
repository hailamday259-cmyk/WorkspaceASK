/**
 * Kaizen: soi sản phẩm model sinh ra, đối chiếu chuẩn, rút ra bài học.
 *
 * ĐÂY KHÔNG PHẢI TRAIN LẠI MÔ HÌNH. Không ai đụng được vào trọng số của
 * OpenAI hay Anthropic từ đây. Cái chạy thật là:
 *
 *   sản phẩm → Claude chấm theo chuẩn → rút luật ngắn → NGƯỜI DUYỆT
 *   → luật được dán vào prompt mọi lần sau, cho BẤT KỲ model nào
 *
 * Hiệu quả thực tế giống "nó học dần", nhưng cơ chế khác hẳn, và khác theo
 * hướng hợp với việc này hơn: thấy được từng luật, sửa được, bỏ được, có hiệu
 * lực ngay, không tốn tiền train, và không khoá vào một nhà cung cấp.
 *
 * Chạy theo lịch (pg_cron gọi vào đây), hoặc quản trị bấm tay trên dashboard.
 */

import { doc, them, sua, coKhoaMayChu } from '../_shared/db.ts'

const CORS = {
  'Access-Control-Allow-Origin': Deno.env.get('CORS_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-kaizen-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })

/** Cắt bớt bài quá dài. Một bài 20 nghìn chữ không soi hết trong một lượt, và
 *  cắt rồi nói rõ vẫn trung thực hơn là lặng lẽ gửi đi rồi tràn ngữ cảnh. */
const CAT = 6000
const cat = (s: string) =>
  s.length <= CAT ? s : s.slice(0, CAT) + `\n\n[…cắt bớt, bài dài ${s.length} ký tự]`

export const LUOC_DO = {
  type: 'object',
  additionalProperties: false,
  required: ['danh_gia', 'bai_hoc'],
  properties: {
    danh_gia: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['ket_qua_id', 'diem', 'dat', 'loi'],
        properties: {
          ket_qua_id: { type: 'string' },
          diem: { type: 'integer', description: '0–100 theo mức đạt chuẩn.' },
          dat: { type: 'boolean' },
          loi: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['muc', 'trich', 'vi_sao', 'sua_thanh'],
              properties: {
                muc: { type: 'string', enum: ['nang', 'vua', 'nho'] },
                trich: { type: 'string', description: 'Trích ĐÚNG đoạn sai trong bài.' },
                vi_sao: { type: 'string', description: 'Sai điều nào trong chuẩn.' },
                sua_thanh: { type: 'string', description: 'Viết lại cho đúng.' },
              },
            },
          },
        },
      },
    },
    bai_hoc: {
      type: 'array',
      description: 'Luật rút ra, chỉ cho lỗi LẶP LẠI hoặc nặng. Không có thì để mảng rỗng.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['noi_dung', 'vi_du_sai', 'vi_du_dung'],
        properties: {
          noi_dung: { type: 'string', description: 'Một câu lệnh ngắn cho model lần sau.' },
          vi_du_sai: { type: 'string' },
          vi_du_dung: { type: 'string' },
        },
      },
    },
  },
} as const

export const LOI_HE_THONG = `Bạn soi sản phẩm do một mô hình AI viết ra, đối chiếu với chuẩn nghề của
một công ty SEO, rồi rút ra luật để lần sau làm đúng hơn.

Quy tắc:
- Chấm theo ĐÚNG bản chuẩn được đưa, không theo ý riêng của bạn về văn hay dở.
- Mỗi lỗi phải TRÍCH đúng đoạn trong bài. Không nhận nhận xét chung chung kiểu
  "văn chưa tự nhiên" mà không chỉ ra câu nào.
- sua_thanh phải là câu viết lại được, không phải lời khuyên.
- bai_hoc chỉ rút khi lỗi LẶP LẠI ở nhiều bài, hoặc là một lỗi nặng rõ ràng.
  Một lỗi lặt vặt xuất hiện đúng một lần thì đừng biến thành luật: luật nhiều
  quá sẽ loãng và bắt đầu mâu thuẫn nhau.
- Mỗi bai_hoc viết như một câu lệnh ngắn cho lần sau, ví dụ "Mỗi H2 phải chứa
  ít nhất một từ khoá LSI trong bộ đã giao."
- Nếu bài đã đạt chuẩn, cứ nói đạt. Đừng bới lỗi cho có.`

async function hoiClaude(khoa: string, nhacNho: string) {
  const moHinh = Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-opus-5-6'
  const diaChi = Deno.env.get('ANTHROPIC_BASE_URL') ?? 'https://api.anthropic.com'
  const r = await fetch(`${diaChi}/v1/messages`, {
    method: 'POST',
    headers: {
      'x-api-key': khoa,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: moHinh,
      max_tokens: 8000,
      // Soi bài theo chuẩn là việc phải đọc kỹ, nên high chứ không medium.
      output_config: { effort: 'high', format: { type: 'json_schema', schema: LUOC_DO } },
      system: [{ type: 'text', text: LOI_HE_THONG, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: nhacNho }],
    }),
  })
  if (!r.ok) throw new Error(`Claude ${r.status}: ${(await r.text()).slice(0, 300)}`)
  const d = await r.json()
  if (d.stop_reason !== 'end_turn') throw new Error(`Claude dừng vì: ${d.stop_reason}`)
  const k = (d.content ?? []).find((b: { type: string }) => b.type === 'text')
  if (!k) throw new Error('Claude không trả về nội dung.')
  return {
    kq: JSON.parse(k.text),
    ton: { vao: d.usage?.input_tokens ?? 0, ra: d.usage?.output_tokens ?? 0 },
  }
}

interface CaiDat { cho_phep_train: boolean; tu_duyet_bai_hoc: boolean; so_bai_moi_lan: number }
interface KetQua {
  id: string; chuan_ma: string | null; ben: string
  mo_hinh: string | null; dau_vao: string | null; dau_ra: string
}
interface Chuan { ma: string; ten: string; noi_dung: string }
interface BaiHoc { id: string; noi_dung: string; so_lan_gap: number; trang_thai: string }

/** So khớp bài học: bỏ dấu câu, gộp khoảng trắng, không phân biệt hoa thường.
 *  Claude diễn đạt lại cùng một luật với dấu chấm khác là chuyện thường, mà
 *  mỗi lần như thế lại đẻ một dòng mới thì hàng chờ duyệt sẽ ngập sau một tuần. */
const chuanHoa = (s: string) =>
  s.toLowerCase().normalize('NFC').replace(/[.,;:!?"'«»“”‘’]/g, '').replace(/\s+/g, ' ').trim()

export async function chayQuet(khoaClaude: string) {
  const [cd] = await doc<CaiDat>('cai_dat?select=*&limit=1')
  if (!cd) throw new Error('Không đọc được cài đặt.')

  // Ô tick tắt thì KHÔNG làm gì, nhưng vẫn ghi lại là đã bỏ qua — để sau này
  // nhìn lịch sử biết hệ thống im vì bị tắt, chứ không phải vì hỏng.
  if (!cd.cho_phep_train) {
    const ly = 'Ô "Cho phép AI training Model" đang tắt.'
    await them('lan_quet', {
      trang_thai: 'bo_qua', xong_luc: new Date().toISOString(), ly_do_bo_qua: ly,
    })
    return { bo_qua: true, ly_do: ly }
  }

  const [quet] = await them<{ id: string }>('lan_quet', { trang_thai: 'dang_chay' })

  try {
    const gioiHan = Math.min(Math.max(cd.so_bai_moi_lan, 1), 100)
    const ds = await doc<KetQua>(
      `ket_qua_model?da_soi=is.false&chuan_ma=not.is.null&order=tao_luc.asc&limit=${gioiHan}`,
    )
    if (!ds.length) {
      await sua(`lan_quet?id=eq.${quet.id}`, {
        trang_thai: 'xong', xong_luc: new Date().toISOString(),
      })
      return { so_ket_qua: 0, thong_diep: 'Không có sản phẩm nào chờ soi.' }
    }

    // Gom theo chuẩn: mỗi chuẩn một lượt gọi, để Claude thấy nhiều bài cùng
    // loại một lúc — đó là cách duy nhất nhận ra lỗi nào LẶP LẠI.
    const nhom = new Map<string, KetQua[]>()
    for (const k of ds) {
      const m = k.chuan_ma!
      if (!nhom.has(m)) nhom.set(m, [])
      nhom.get(m)!.push(k)
    }

    let soDat = 0, soBaiHocMoi = 0
    const ton = { vao: 0, ra: 0 }

    for (const [chuanMa, bai] of nhom) {
      const [chuan] = await doc<Chuan>(`chuan_skill?ma=eq.${chuanMa}&dang_dung=is.true&select=*`)
      if (!chuan) continue

      // Lấy HẾT bài học của chuẩn này, không chỉ cái đang dùng: cái đang chờ
      // duyệt mà không so thì mỗi đêm lại thêm một dòng y hệt, và cái đã bị
      // người ta bỏ thì cứ quay lại đòi duyệt mãi.
      const moiBaiHoc = await doc<BaiHoc>(
        `bai_hoc?chuan_ma=eq.${chuanMa}&select=id,noi_dung,so_lan_gap,trang_thai`,
      )
      const dangDung = moiBaiHoc.filter((b) => b.trang_thai === 'dang_dung')
      const daBo = moiBaiHoc.filter((b) => b.trang_thai === 'bo')

      const nhacNho =
        `# Chuẩn: ${chuan.ten}\n\n${chuan.noi_dung}\n\n` +
        (dangDung.length
          ? '# Luật đang áp dụng (đừng rút lại y hệt)\n' +
            dangDung.map((b) => `- ${b.noi_dung}`).join('\n') + '\n\n'
          : '') +
        (daBo.length
          ? '# Luật người ta đã BỎ — đừng đề xuất lại\n' +
            daBo.map((b) => `- ${b.noi_dung}`).join('\n') + '\n\n'
          : '') +
        '# Các bài cần soi\n\n' +
        bai
          .map(
            (b) =>
              `## ket_qua_id: ${b.id}\n` +
              `Do ${b.ben}${b.mo_hinh ? ` (${b.mo_hinh})` : ''} viết.\n` +
              (b.dau_vao ? `### Đề bài\n${cat(b.dau_vao)}\n` : '') +
              `### Sản phẩm\n${cat(b.dau_ra)}`,
          )
          .join('\n\n---\n\n')

      const { kq, ton: t } = await hoiClaude(khoaClaude, nhacNho)
      ton.vao += t.vao
      ton.ra += t.ra

      const hopLe = new Set(bai.map((b) => b.id))
      for (const d of kq.danh_gia ?? []) {
        // Chỉ nhận đánh giá cho bài CÓ TRONG lượt này. Model bịa ra một id
        // khác là ghi đè nhầm lên bài của người khác.
        if (!hopLe.has(d.ket_qua_id)) continue
        const dat = Boolean(d.dat)
        if (dat) soDat++
        await them('danh_gia_kaizen', {
          ket_qua_id: d.ket_qua_id,
          lan_quet_id: quet.id,
          diem: Math.max(0, Math.min(100, Number(d.diem) || 0)),
          dat,
          loi: Array.isArray(d.loi) ? d.loi : [],
        })
      }

      for (const h of kq.bai_hoc ?? []) {
        const noi = String(h.noi_dung ?? '').trim()
        if (!noi) continue
        // Luật đã có thì tăng số lần gặp, không đẻ thêm dòng — kể cả khi nó
        // đang chờ duyệt, hoặc đã bị người ta bỏ. Bỏ rồi mà vẫn đếm lần gặp
        // thì sau này nhìn ra được "luật này bị bỏ nhưng lỗi vẫn tái diễn".
        const khoa = chuanHoa(noi)
        const trung = moiBaiHoc.find((b) => chuanHoa(b.noi_dung) === khoa)
        if (trung) {
          await sua(`bai_hoc?id=eq.${trung.id}`, { so_lan_gap: trung.so_lan_gap + 1 })
          trung.so_lan_gap++
          continue
        }
        const dong = {
          chuan_ma: chuanMa,
          noi_dung: noi,
          vi_du_sai: h.vi_du_sai ?? null,
          vi_du_dung: h.vi_du_dung ?? null,
          // Mặc định chờ người duyệt. Tự duyệt là tuỳ chọn, và màn hình nói rõ
          // rủi ro: AI tự viết luật cho chính nó thì không còn ai chặn trôi.
          trang_thai: cd.tu_duyet_bai_hoc ? 'dang_dung' : 'cho_duyet',
          duyet_luc: cd.tu_duyet_bai_hoc ? new Date().toISOString() : null,
        }
        const [moi] = await them<BaiHoc>('bai_hoc', dong)
        // Nhớ lại ngay, để hai bài học giống nhau trong CÙNG một lượt trả về
        // cũng không đẻ hai dòng.
        if (moi) moiBaiHoc.push({ ...moi, so_lan_gap: 1 })
        soBaiHocMoi++
      }

      await sua(`ket_qua_model?id=in.(${bai.map((b) => b.id).join(',')})`, { da_soi: true })
    }

    await sua(`lan_quet?id=eq.${quet.id}`, {
      trang_thai: 'xong',
      xong_luc: new Date().toISOString(),
      so_ket_qua: ds.length,
      so_dat: soDat,
      so_bai_hoc_moi: soBaiHocMoi,
      ton,
    })
    return { so_ket_qua: ds.length, so_dat: soDat, so_bai_hoc_moi: soBaiHocMoi, ton }
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    await sua(`lan_quet?id=eq.${quet.id}`, {
      trang_thai: 'loi', xong_luc: new Date().toISOString(), loi: m.slice(0, 500),
    })
    throw e
  }
}

// import.meta.main chỉ đúng khi file này là điểm vào — tức là khi Supabase
// chạy nó như một Edge Function. Nhờ vậy bài kiểm nhập được chayQuet() mà
// không dựng lên một máy chủ thừa.
export const xuLy = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return json({ loi: 'Chỉ nhận POST.' }, 405)

  // Hai đường vào: lịch tự động mang theo bí mật, hoặc quản trị bấm tay.
  // Không có đường nào khác — hàm này ghi được vào mọi bảng.
  const biMat = Deno.env.get('KAIZEN_SECRET')
  const theoLich = Boolean(biMat && req.headers.get('x-kaizen-secret') === biMat)
  if (!theoLich) {
    const auth = req.headers.get('Authorization') ?? ''
    if (!auth.toLowerCase().startsWith('bearer ')) return json({ loi: 'Thiếu quyền.' }, 401)
    // Hỏi Supabase xem người này là ai, dưới chính quyền của họ: token giả
    // hoặc hết hạn thì câu này trả rỗng.
    const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/nguoi?select=vai_tro`, {
      headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '', authorization: auth },
    })
    const ds = r.ok ? await r.json() : []
    const toi = Array.isArray(ds) ? ds.find((x: { vai_tro?: string }) => x?.vai_tro) : null
    if (!toi || toi.vai_tro !== 'quan_tri') {
      return json({ loi: 'Chỉ quản trị chạy được lần quét.' }, 403)
    }
  }

  if (!coKhoaMayChu) {
    return json({ loi: 'Thiếu SUPABASE_SERVICE_ROLE_KEY hoặc SUPABASE_SECRET_KEY.' }, 503)
  }
  const khoaClaude = Deno.env.get('ANTHROPIC_API_KEY')
  if (!khoaClaude) {
    return json(
      { loi: 'Kaizen cần khoá Claude. Chạy ./supabase/dat-khoa.sh.', chua_cau_hinh: true },
      503,
    )
  }

  try {
    return json(await chayQuet(khoaClaude))
  } catch (e) {
    console.error('Kaizen hỏng:', e instanceof Error ? e.message : String(e))
    return json({ loi: 'Lần quét hỏng. Xem màn Kaizen AI để biết chi tiết.' }, 500)
  }
}

if (import.meta.main) Deno.serve(xuLy)

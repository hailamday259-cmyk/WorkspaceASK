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

import { CORS, traLoiPreflight } from '../_shared/cors.ts'
import { nguoiDangGoi } from '../_shared/aiDangGoi.ts'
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

/**
 * Lượt hỏi THỨ HAI, tách hẳn khỏi lượt chấm bài.
 *
 * Gộp vào lượt chấm thì rẻ hơn một lần gọi, nhưng hai việc này cần hai thứ
 * khác nhau trong cửa sổ ngữ cảnh: chấm bài cần sản phẩm, viết lại chuẩn cần
 * toàn văn bước chuẩn và toàn bộ bài học. Nhét cả hai vào một lượt thì cái
 * nào cũng bị cắt.
 */
export const LUOC_DO_DE_XUAT = {
  type: 'object',
  additionalProperties: false,
  required: ['nen_sua', 'van_moi', 'ly_do'],
  properties: {
    nen_sua: {
      type: 'boolean',
      description: 'false nếu bước chuẩn đã ổn, bài học chỉ là chuyện lặt vặt.',
    },
    van_moi: {
      type: 'string',
      description: 'TOÀN VĂN bước chuẩn sau khi sửa, không phải phần khác biệt. '
        + 'Để chuỗi rỗng khi nen_sua là false.',
    },
    ly_do: {
      type: 'string',
      description: 'Vì sao sửa, nói theo đúng các bài học đã đưa.',
    },
  },
} as const

export const LOI_HE_THONG_DE_XUAT = `Bạn sửa lại VĂN của một bước chuẩn nghề, dựa trên những bài học đã rút ra từ
các lần chạy trước.

Quy tắc:
- Trả về TOÀN VĂN bước chuẩn sau khi sửa, giữ nguyên bố cục và giọng của bản
  cũ. Đây là văn bản người ta sẽ đọc và sửa tiếp, không phải bản vá.
- Chỉ sửa những chỗ mà BÀI HỌC ĐÃ ĐƯA chỉ ra. Không nhân tiện viết lại cho
  hay hơn: người duyệt sẽ phải dò từng dòng xem bạn đổi gì, và một bản viết
  lại toàn bộ là một bản không ai duyệt nổi.
- Giữ nguyên mọi luật cứng về an toàn và sự thật trong bản cũ. Không được nới
  lỏng, không được bỏ đi, kể cả khi bài học nói ngược lại.
- Nếu các bài học chỉ là chuyện lặt vặt, hoặc đã nằm sẵn trong văn cũ, thì đặt
  nen_sua = false. Không sửa cho có.
- Nếu trước đây có đề xuất đã bị TỪ CHỐI, đọc lý do rồi ĐỪNG đề xuất lại thứ
  tương tự.`

async function hoiClaude(
  khoa: string, nhacNho: string,
  luocDo: unknown = LUOC_DO, heThong: string = LOI_HE_THONG,
) {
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
      output_config: { effort: 'high', format: { type: 'json_schema', schema: luocDo } },
      system: [{ type: 'text', text: heThong, cache_control: { type: 'ephemeral' } }],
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

interface CaiDat {
  cho_phep_train: boolean; tu_duyet_bai_hoc: boolean; so_bai_moi_lan: number
  de_xuat_sua_skill: boolean; nguong_de_xuat: number
}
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


/**
 * Đề xuất sửa văn một bước chuẩn, dựa trên bài học đã tích lại.
 *
 * GHI VÀO de_xuat_skill, KHÔNG GHI VÀO chuan_skill. Đó là điểm cốt tử của cả
 * phần này: AI sửa văn skill của chính nó là vòng lặp không ai đứng ngoài.
 * Cùng một nếp với soan-lich (không ghi thẳng vào viec).
 *
 * Trả về 1 nếu có ghi một đề xuất, 0 nếu không. Không ném lỗi: một lượt đề
 * xuất hỏng thì không được làm hỏng cả lượt quét — chấm bài và bài học là
 * phần chính, đề xuất là phần thêm.
 */
async function deXuatSuaVan(
  khoa: string, cd: CaiDat, chuan: Chuan,
  baiHoc: BaiHoc[], lanQuetId: string, ton: { vao: number; ra: number },
): Promise<number> {
  if (!cd.de_xuat_sua_skill) return 0

  const dangDung = baiHoc.filter((b) => b.trang_thai === 'dang_dung')
  if (dangDung.length < cd.nguong_de_xuat) return 0

  // Đã có một đề xuất đang chờ cho bước này thì thôi. Không chồng thêm: hàng
  // chờ duyệt mà có ba bản viết lại cùng một bước thì không ai duyệt nổi, và
  // áp bản nào cũng làm hai bản kia thành rác.
  const dangCho = await doc<{ id: string }>(
    `de_xuat_skill?chuan_ma=eq.${chuan.ma}&trang_thai=eq.cho_duyet&select=id&limit=1`)
  if (dangCho.length > 0) return 0

  // Lý do từ chối của những lần trước, để không đề xuất lại thứ vừa bị bác.
  const daBac = await doc<{ ly_do_tu_choi: string | null }>(
    `de_xuat_skill?chuan_ma=eq.${chuan.ma}&trang_thai=eq.tu_choi` +
    `&select=ly_do_tu_choi&order=duyet_luc.desc&limit=5`)

  const nhacNho = [
    `# Bước chuẩn hiện tại: ${chuan.ten} (${chuan.ma})`,
    '',
    chuan.noi_dung,
    '',
    '# Bài học đã rút ra từ các lần chạy',
    ...dangDung.map((b, i) => `${i + 1}. ${b.noi_dung} (gặp ${b.so_lan_gap} lần)`),
    daBac.length > 0
      ? '\n# Đề xuất trước đây đã BỊ TỪ CHỐI, đừng lặp lại\n'
        + daBac.map((d) => `- ${d.ly_do_tu_choi ?? 'không ghi lý do'}`).join('\n')
      : '',
  ].filter(Boolean).join('\n')

  try {
    const { kq, ton: t } = await hoiClaude(
      khoa, nhacNho, LUOC_DO_DE_XUAT, LOI_HE_THONG_DE_XUAT)
    ton.vao += t.vao
    ton.ra += t.ra

    if (!kq.nen_sua) return 0
    const vanMoi = String(kq.van_moi ?? '').trim()
    if (!vanMoi) return 0
    // Trả về y nguyên văn cũ thì không phải đề xuất.
    if (vanMoi === chuan.noi_dung.trim()) return 0
    // Văn mới ngắn hơn một nửa văn cũ gần như luôn là Claude trả về bản tóm
    // tắt thay vì toàn văn. Áp nhầm bản đó là mất trắng nửa bước chuẩn, nên
    // bỏ qua chứ không đưa ra cho người ta duyệt.
    if (vanMoi.length < chuan.noi_dung.trim().length / 2) return 0

    await them('de_xuat_skill', {
      chuan_ma: chuan.ma,
      van_cu: chuan.noi_dung,
      van_moi: vanMoi,
      ly_do: String(kq.ly_do ?? '').slice(0, 2000),
      bai_hoc_ids: dangDung.map((b) => b.id),
      lan_quet_id: lanQuetId,
      trang_thai: 'cho_duyet',
    })
    return 1
  } catch {
    // Nuốt lỗi CÓ CHỦ Ý, xem mô tả hàm. Lượt quét vẫn phải xong.
    return 0
  }
}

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

    let soDat = 0, soBaiHocMoi = 0, soDeXuat = 0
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

      soDeXuat += await deXuatSuaVan(
        khoaClaude, cd, chuan, moiBaiHoc, quet.id, ton)
    }

    await sua(`lan_quet?id=eq.${quet.id}`, {
      trang_thai: 'xong',
      xong_luc: new Date().toISOString(),
      so_ket_qua: ds.length,
      so_dat: soDat,
      so_bai_hoc_moi: soBaiHocMoi,
      ton,
    })
    return {
      so_ket_qua: ds.length, so_dat: soDat, so_bai_hoc_moi: soBaiHocMoi,
      so_de_xuat: soDeXuat, ton,
    }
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
  if (req.method === 'OPTIONS') return traLoiPreflight(req)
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
    // ĐÃ TỪNG HỎNG Ở ĐÂY: bản cũ đọc /nguoi?select=vai_tro rồi .find hàng đầu
    // tiên có vai trò. RLS cho mọi người đăng nhập đọc cả bảng, nên câu đó
    // trả về NGƯỜI KHÁC, và một tài khoản Chỉ xem vẫn chạy được lần quét.
    const toi = await nguoiDangGoi(auth)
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

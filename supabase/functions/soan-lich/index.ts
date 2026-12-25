/**
 * Edge Function: soạn sẵn lịch việc theo lịch chạy, để người duyệt.
 *
 * KHÔNG BAO GIỜ GHI THẲNG VÀO BẢNG viec. Nó chỉ ghi vào de_xuat_lich với
 * trạng thái cho_duyet, đúng như migration 0004 đã chốt từ đầu. Lý do rất
 * cụ thể, lấy từ chính những lỗi đã gặp: model trả việc thiếu giờ, đọc nhầm
 * tên sheet, bịa tên dự án chưa có. Mấy thứ đó sai mà KHÔNG KÊU — việc đã
 * vào bảng thì chảy tiếp sang Gantt, quỹ giờ và KPI của nhân sự thật. Dọn
 * một lô sai tốn nhiều thời gian hơn ngồi duyệt nó.
 *
 * LUẬT NGƯỜI DÙNG ĐẶT NGÀY 2026-12-25: mọi model AI đều phải đọc qua skill.
 * Hàm này đọc skill từ bảng chuan_skill rồi mới gọi model, và ghi lại mã
 * skill đã dùng vào đề xuất. Không có skill nào trong kho thì nó DỪNG, chứ
 * không chạy chay — chạy chay là đúng thứ luật này cấm.
 *
 * Vào bằng một trong hai đường:
 *   - header x-soan-secret khớp secret SOAN_SECRET (cho bộ lịch bên ngoài)
 *   - JWT của một tài khoản quan_tri (cho nút "Chạy thử ngay" trong app)
 */

import { CORS, traLoiPreflight } from '../_shared/cors.ts'
import { coKhoaMayChu, doc, them } from '../_shared/db.ts'
import { goiModel, type ChuanChoModel } from '../_shared/goiModel.ts'
import { xepLoaiBenh } from '../_shared/benhNhaCungCap.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status, headers: { ...CORS, 'Content-Type': 'application/json' },
  })

/** Skill dùng để soạn lịch. Không có nó trong kho thì không chạy. */
const MA_SKILL = 'lap_lich_tu_ke_hoach'

interface DuAn {
  id: string; ma: string; ten: string
  ngay_bat_dau: string | null; ngay_ket_thuc: string | null
}
interface Viec {
  id: string; ten: string; du_an_id: string | null
  han: string | null; trang_thai: string
}
interface DinhMuc { ma: string; ten: string; gio_uoc: number }

/** Ngày hôm nay theo giờ Việt Nam, không theo giờ máy chủ. */
function homNayVN(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)
}

export function dungBoiCanh(
  duAn: DuAn, viec: Viec[], dinhMuc: DinhMuc[], tuNgay: string, denNgay: string,
): string {
  const dangMo = viec.filter((v) => v.trang_thai !== 'xong' && v.trang_thai !== 'huy')
  return [
    `Dự án: ${duAn.ten} (mã ${duAn.ma}).`,
    duAn.ngay_bat_dau ? `Dự án chạy từ ${duAn.ngay_bat_dau}` +
      (duAn.ngay_ket_thuc ? ` đến ${duAn.ngay_ket_thuc}.` : '.') : '',
    '',
    `Việc đang mở trong dự án (${dangMo.length}):`,
    dangMo.length
      ? dangMo.slice(0, 60).map((v) => `- ${v.ten} (${v.trang_thai}${v.han ? `, hạn ${v.han}` : ''})`).join('\n')
      : '- chưa có việc nào',
    '',
    'Định mức giờ của công ty, dùng đúng tên này thì khỏi phải đoán giờ:',
    dinhMuc.map((d) => `- ${d.ten}: ${d.gio_uoc}h`).join('\n'),
    '',
    `Hãy đề xuất việc cho khoảng ${tuNgay} đến ${denNgay}.`,
    'CHỈ đề xuất việc CHƯA có ở trên. Đừng lặp lại việc đang mở.',
    'Mỗi việc phải có tên khớp một dòng định mức, hoặc nói rõ gio_uoc.',
    'Không có gì đáng làm thêm thì trả y_dinh rỗng — thà không đề xuất gì',
    'còn hơn đẻ việc cho đủ số.',
  ].filter(Boolean).join('\n')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return traLoiPreflight(req)
  if (req.method !== 'POST') return json({ loi: 'Chỉ nhận POST.' }, 405)

  const biMat = Deno.env.get('SOAN_SECRET')
  const theoLich = Boolean(biMat && req.headers.get('x-soan-secret') === biMat)
  const auth = req.headers.get('Authorization') ?? ''
  if (!theoLich && !auth.toLowerCase().startsWith('bearer ')) {
    return json({ loi: 'Thiếu phiên đăng nhập hoặc x-soan-secret.' }, 401)
  }
  if (!coKhoaMayChu) {
    return json({ loi: 'Thiếu SUPABASE_SERVICE_ROLE_KEY hoặc SUPABASE_SECRET_KEY.' }, 503)
  }

  const kClaude = Deno.env.get('ANTHROPIC_API_KEY')
  const kOpenAI = Deno.env.get('OPENAI_API_KEY')
  const kGemini = Deno.env.get('GEMINI_API_KEY')
  const ep = (Deno.env.get('NHA_CUNG_CAP') ?? '').toLowerCase()
  const ben =
    ep === 'gemini' ? (kGemini ? 'gemini' : null)
    : ep === 'claude' ? (kClaude ? 'claude' : null)
    : ep === 'openai' ? (kOpenAI ? 'openai' : null)
    : kGemini ? 'gemini' : kClaude ? 'claude' : kOpenAI ? 'openai' : null
  if (!ben) return json({ loi: 'Chưa cấu hình khoá API nào.' }, 503)

  let tuNgay = '', denNgay = '', chiDuAn = ''
  try {
    const b = await req.json().catch(() => ({}))
    tuNgay = typeof b.tu_ngay === 'string' ? b.tu_ngay : ''
    denNgay = typeof b.den_ngay === 'string' ? b.den_ngay : ''
    chiDuAn = typeof b.du_an_id === 'string' ? b.du_an_id : ''
  } catch { /* thân rỗng cũng được */ }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(tuNgay)) {
    // Mặc định: bảy ngày tới. Bộ lịch bên ngoài chỉ cần gọi, khỏi tính ngày.
    const n = homNayVN()
    tuNgay = n
    denNgay = new Date(Date.parse(n) + 7 * 86400_000).toISOString().slice(0, 10)
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(denNgay)) return json({ loi: 'den_ngay sai dạng.' }, 400)

  try {
    // 1. Skill TRƯỚC. Không có thì dừng, không chạy chay.
    const chuan = await doc<ChuanChoModel & { dang_dung: boolean }>(
      `chuan_skill?ma=eq.${MA_SKILL}&dang_dung=is.true&select=ma,ten,noi_dung,dang_dung`)
    if (!chuan.length) {
      return json({
        loi: `Chưa có skill ${MA_SKILL} trong kho, nên không soạn gì cả. `
          + 'Vào Kho skill bấm "Nạp skill vào kho" rồi chạy lại.',
        bo_qua: true,
      }, 412)
    }
    const dungChuan: ChuanChoModel[] = chuan.map((c) => ({
      ma: c.ma, ten: c.ten, noi_dung: c.noi_dung,
    }))

    const loc = chiDuAn ? `&id=eq.${chiDuAn}` : ''
    const dsDuAn = await doc<DuAn>(
      `du_an?dang_chay=is.true${loc}&select=id,ma,ten,ngay_bat_dau,ngay_ket_thuc`)
    if (!dsDuAn.length) return json({ bo_qua: true, ly_do: 'Không có dự án nào đang chạy.' })

    const dinhMuc = await doc<DinhMuc>('dinh_muc_viec?select=ma,ten,gio_uoc&order=ten')
    const daSoan: { du_an: string; so_viec: number; de_xuat_id: string | null; loi?: string }[] = []

    for (const da of dsDuAn) {
      try {
        const viec = await doc<Viec>(
          `viec?du_an_id=eq.${da.id}&select=id,ten,du_an_id,han,trang_thai`)
        const kq = await goiModel({
          ben,
          cau: dungBoiCanh(da, viec, dinhMuc, tuNgay, denNgay),
          nhacNho: `Hôm nay là ${homNayVN()}.\n`,
          chuan: dungChuan,
          khoa: { claude: kClaude, openai: kOpenAI, gemini: kGemini },
        })

        const d = kq.tho as { tom_tat?: string; y_dinh?: unknown[] }
        const yd = Array.isArray(d.y_dinh) ? d.y_dinh : []
        const tenDaCo = new Set(viec.map((v) => v.ten.toLowerCase().trim()))
        const tenDinhMuc = new Map(dinhMuc.map((x) => [x.ten.toLowerCase().trim(), x.gio_uoc]))

        const moi = yd
          .filter((y): y is Record<string, unknown> => !!y && typeof y === 'object')
          .filter((y) => y.loai === 'tao_viec' && typeof y.ten === 'string' && y.ten.trim())
          // Model hay đề xuất lại việc đã có dù đã dặn. Lọc ở đây chứ không
          // tin lời dặn: người duyệt mở ra thấy trùng là mất lòng tin cả lô.
          .filter((y) => !tenDaCo.has(String(y.ten).toLowerCase().trim()))
          .slice(0, 30)
          .map((y) => {
            const ten = String(y.ten).trim()
            const gioNoi = typeof y.gio_uoc === 'number' && y.gio_uoc > 0 ? y.gio_uoc : null
            return {
              viec_id: null,
              ten,
              nguoi_lam_id: null,
              bat_dau: null,
              han: typeof y.han === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(y.han) ? y.han : denNgay,
              // Giờ: model nói → định mức theo tên → 2 giờ tạm tính.
              gio_uoc: gioNoi ?? tenDinhMuc.get(ten.toLowerCase()) ?? 2,
              du_an_id: da.id,
              lat: [],
              chuan_ma: MA_SKILL,
              vi_sao: typeof y.ly_do === 'string' ? y.ly_do : null,
            }
          })

        if (!moi.length) { daSoan.push({ du_an: da.ten, so_viec: 0, de_xuat_id: null }); continue }

        const dx = await them<{ id: string }>('de_xuat_lich', {
          nguoi_yeu_cau_id: null,
          nguon: 'tu_dong',
          chuan_ma: [MA_SKILL],
          mo_hinh: kq.moHinh,
          tom_tat: `${da.ten}: ${moi.length} việc đề xuất cho ${tuNgay} → ${denNgay}`,
          viec_de_xuat: moi,
          canh_bao: [],
        })
        daSoan.push({
          du_an: da.ten, so_viec: moi.length,
          de_xuat_id: Array.isArray(dx) ? dx[0]?.id ?? null : null,
        })
      } catch (e) {
        // Một dự án hỏng KHÔNG được làm hỏng cả lượt chạy. Ghi lại rồi đi tiếp.
        const m = e instanceof Error ? e.message : String(e)
        console.error(`Soạn lịch hỏng ở dự án ${da.ma}:`, m)
        daSoan.push({ du_an: da.ten, so_viec: 0, de_xuat_id: null, loi: xepLoaiBenh(m, ben).cau })
      }
    }

    return json({
      ben, chuan_da_dung: [MA_SKILL], tu_ngay: tuNgay, den_ngay: denNgay,
      so_du_an: dsDuAn.length,
      so_de_xuat: daSoan.filter((x) => x.de_xuat_id).length,
      chi_tiet: daSoan,
    })
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    console.error('Soạn lịch hỏng:', m)
    return json({ loi: xepLoaiBenh(m, ben).cau }, 502)
  }
})

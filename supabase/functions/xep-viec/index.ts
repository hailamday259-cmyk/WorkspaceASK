/**
 * Tự giao việc cho agent rồi rút hàng đợi ra chạy.
 *
 * Hai lối vào, CỐ Ý khác nhau:
 *
 *  1. Người bấm trong app — gửi JWT. Phải là quản trị hoặc quản lý.
 *  2. Lịch tự động (pg_cron) — gửi header x-xep-secret khớp XEP_SECRET.
 *
 * Lối 2 chạy bằng khoá máy chủ nên KHÔNG có RLS bảo vệ. Đó là lý do cửa an
 * toàn phải là danh sách trắng: chỉ bước chuẩn có chuan_skill.tu_chay_duoc
 * = true mới được rút ra chạy, và cột đó chỉ quản trị bật được (trigger
 * chot_co_tu_chay trong migration 0018 chốt việc đó, vì policy ghi của
 * chuan_skill vốn cho cả quản lý).
 *
 * Ba chốt chặn nữa:
 *  - Hết hạn mức (han_muc_ai.con_luot <= 0) thì dừng, không chạy tiếp.
 *  - Mỗi việc tối đa 3 lần thử rồi chuyển 'hong' và chờ người.
 *  - Mỗi lượt chạy tối đa MOI_LUOT việc, để một lượt cron không tiêu hết
 *    hạn mức cả ngày.
 *
 * Giống soan-lich, hàm này KHÔNG tự đổi viec.trang_thai sang 'xong'. Nó ghi
 * kết quả vào ket_qua_model và đánh dấu tu_agent; người mới là bên quyết việc
 * đã xong hay chưa.
 */

import { doc, them, sua, coKhoaMayChu } from '../_shared/db.ts'
import { nguoiDangGoi } from '../_shared/aiDangGoi.ts'
import {
  aiLamDuoc, chayAskChat, chayBoChayRieng, chayClaude, chayOpenAI, loiHeThong,
  type BaiHoc, type Chuan,
} from '../_shared/chayModel.ts'
import { canCongCu } from '../_shared/askChat.ts'
import { CORS, traLoiPreflight } from '../_shared/cors.ts'

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s, headers: { ...CORS, 'Content-Type': 'application/json' },
  })

/** Tối đa mỗi lượt. Một lượt cron không được tiêu hết hạn mức cả ngày. */
const MOI_LUOT = 3
/** Thử lại quá số này thì chuyển 'hong' và chờ người xem. */
const TOI_DA_THU = 3

interface DongHangDoi {
  id: string
  viec_id: string
  agent_ma: string
  lan_thu: number
  viec: {
    id: string; ten: string; mo_ta: string | null
    chuan_ma: string | null; nguoi_lam_id: string | null; du_an_id: string | null
  } | null
}

/** Tên miền của dự án, để model biết đang làm cho site nào. */
async function mienCuaDuAn(duAnId: string | null): Promise<string | null> {
  if (!duAnId) return null
  const [d] = await doc<{ ten_mien: string | null }>(
    `du_an?id=eq.${duAnId}&select=ten_mien`)
  const m = (d?.ten_mien ?? '').trim().toLowerCase()
    .replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(m) ? m : null
}

/** Chọn nhà cung cấp, đúng thứ tự mà lam-viec dùng. */
function chonBen() {
  const ep = (Deno.env.get('NHA_CUNG_CAP') ?? '').toLowerCase()
  const kClaude = Deno.env.get('ANTHROPIC_API_KEY')
  const kOpenAI = Deno.env.get('OPENAI_API_KEY')
  const diaChiChay = Deno.env.get('BO_CHAY_URL')
  const khoaChay = Deno.env.get('BO_CHAY_KHOA')
  const gocChat = Deno.env.get('ASK_CHAT_URL')
  const mkChat = Deno.env.get('ASK_CHAT_MAT_KHAU')
  const coChat = !!(gocChat && mkChat)
  const ben =
    ep === 'bo_chay' || ep === 'railway' ? 'bo_chay'
      : ep === 'ask_chat' ? 'ask_chat'
      : ep === 'claude' ? 'claude'
      : ep === 'openai' ? 'openai'
      : diaChiChay ? 'bo_chay'
      : kOpenAI ? 'openai'
      : kClaude ? 'claude'
      : coChat ? 'ask_chat'
      : null
  return { ben, kClaude, kOpenAI, diaChiChay, khoaChay, gocChat, mkChat }
}

export async function xuLy(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return traLoiPreflight(req)
  if (req.method !== 'POST') return json({ loi: 'Chỉ nhận POST.' }, 405)
  if (!coKhoaMayChu) return json({ loi: 'Thiếu khoá máy chủ của Supabase.' }, 503)

  // ----- ai đang gọi -----
  const biMat = Deno.env.get('XEP_SECRET')
  const header = req.headers.get('x-xep-secret')
  const tuLich = Boolean(biMat && header && header === biMat)

  let nguoiGoiId: string | null = null
  if (!tuLich) {
    const auth = req.headers.get('Authorization') ?? ''
    if (!auth.toLowerCase().startsWith('bearer ')) {
      return json({ loi: 'Thiếu quyền.' }, 401)
    }
    const toi = await nguoiDangGoi(auth)
    if (!toi) return json({ loi: 'Không xác định được bạn là ai.' }, 403)
    if (toi.dang_lam_viec === false) return json({ loi: 'Tài khoản đã nghỉ việc.' }, 403)
    if (toi.vai_tro !== 'quan_tri' && toi.vai_tro !== 'quan_ly') {
      return json({ loi: 'Chỉ quản trị hoặc quản lý mới chạy hàng đợi.' }, 403)
    }
    nguoiGoiId = toi.id
  }

  let than: { chi_xep?: boolean } = {}
  try { than = await req.json() } catch { /* thân rỗng cũng được */ }

  // ----- bước 1: xếp việc vào hàng đợi -----
  const rXep = await fetch(
    `${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/xep_viec_vao_hang_doi`,
    {
      method: 'POST',
      headers: {
        apikey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
        authorization: `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    },
  )
  const soXep = rXep.ok ? Number(await rXep.text()) : 0
  if (than.chi_xep) return json({ da_xep: soXep, da_chay: 0, chi_xep: true })

  // ----- bước 2: hạn mức -----
  //
  // Đọc hỏng thì DỪNG, không chạy tiếp. Trước đây chỗ này để lỗi ném thẳng
  // ra ngoài, và một lần bảng han_muc_ai chưa mở quyền đã làm cả lượt chết
  // với 500 — tức là hàng đợi im lặng không chạy mà không ai biết vì sao.
  //
  // Dừng chứ không chạy bừa: chốt này canh tiền. Không đọc được ngân sách
  // thì mặc định là không tiêu, chứ không phải coi như còn.
  let rHm: { con_luot: number }[]
  try {
    rHm = await doc<{ con_luot: number }>(
      'han_muc_ai?select=con_luot&order=luc.desc&limit=1')
  } catch (e) {
    return json({
      da_xep: soXep, da_chay: 0, dung_vi: 'khong_doc_duoc_han_muc',
      loi: 'Không đọc được hạn mức nên dừng, không chạy lượt nào: '
        + (e instanceof Error ? e.message : String(e)).slice(0, 200),
    }, 503)
  }
  if (rHm.length > 0 && rHm[0].con_luot <= 0) {
    return json({
      da_xep: soXep, da_chay: 0,
      dung_vi: 'het_han_muc',
      loi: 'Hết hạn mức của nhà cung cấp — hàng đợi dừng, không chạy lượt nào.',
    })
  }

  const cfg = chonBen()
  if (!cfg.ben) {
    return json({
      da_xep: soXep, da_chay: 0, dung_vi: 'chua_co_khoa',
      loi: 'Chưa có khoá model. Chạy ./supabase/dat-khoa.sh.',
    }, 503)
  }

  // ----- bước 3: rút hàng đợi -----
  // CHỈ lấy trạng thái 'cho'. Việc 'can_duyet' nằm yên cho tới khi người duyệt
  // đổi sang 'cho' — đó là toàn bộ cửa an toàn.
  const hang = await doc<DongHangDoi>(
    `hang_doi_agent?trang_thai=eq.cho&lan_thu=lt.${TOI_DA_THU}` +
      `&select=id,viec_id,agent_ma,lan_thu,viec:viec_id(id,ten,mo_ta,chuan_ma,nguoi_lam_id,du_an_id)` +
      `&order=tao_luc.asc&limit=${MOI_LUOT}`,
  )

  const xong: string[] = []
  const hong: { viec_id: string; loi: string }[] = []

  for (const d of hang) {
    const v = d.viec
    const ghiHong = async (m: string) => {
      const lan = d.lan_thu + 1
      await sua(`hang_doi_agent?id=eq.${d.id}`, {
        trang_thai: lan >= TOI_DA_THU ? 'hong' : 'cho',
        lan_thu: lan, loi: m.slice(0, 400),
      })
      hong.push({ viec_id: d.viec_id, loi: m.slice(0, 200) })
    }

    if (!v || !v.chuan_ma) { await ghiHong('Việc không còn, hoặc chưa gắn bước chuẩn.'); continue }

    await sua(`hang_doi_agent?id=eq.${d.id}`, {
      trang_thai: 'dang_chay', chay_luc: new Date().toISOString(),
    })

    try {
      const [chuan] = await doc<Chuan>(
        `chuan_skill?ma=eq.${v.chuan_ma}&dang_dung=is.true&tu_chay_duoc=is.true` +
          `&select=ma,ten,noi_dung`)
      // Kiểm cờ LẦN NỮA ở đây, không chỉ tin lúc xếp: giữa lúc xếp và lúc
      // chạy có thể hàng giờ, và quản trị có thể đã tắt cờ đi trong khoảng đó.
      if (!chuan) {
        await ghiHong(`Bước ${v.chuan_ma} không còn được phép tự chạy.`); continue
      }
      if (!aiLamDuoc(chuan.noi_dung)) {
        await ghiHong(`Bước "${chuan.ten}" không phải bước AI làm.`); continue
      }

      const mien = await mienCuaDuAn(v.du_an_id)
      if (!mien) { await ghiHong('Dự án của việc này chưa khai tên miền.'); continue }

      if (cfg.ben === 'ask_chat' && canCongCu(chuan.noi_dung)) {
        await ghiHong(
          `Bước "${chuan.ten}" bắt trích bằng chứng từ dữ liệu công cụ, mà dịch ` +
          `vụ chat không mở được trang.`)
        continue
      }

      const baiHoc = await doc<BaiHoc>(
        `bai_hoc?chuan_ma=eq.${chuan.ma}&trang_thai=eq.dang_dung` +
          `&select=noi_dung,vi_du_sai,vi_du_dung&order=so_lan_gap.desc`)

      // Tệp gắn vào việc — nội dung đã được rút thành chữ LÚC TẢI LÊN, nên
      // ở đây chỉ đọc cột chu chứ không tải tệp về. Hàm này chạy trên máy chủ
      // Deno, không mở được .xlsx nén nhị phân; bộ đọc đó nằm ở trình duyệt.
      const dsTep = await doc<{ ten: string; chu: string | null; doc_duoc: boolean }>(
        `tep?viec_id=eq.${v.id}&select=ten,chu,doc_duoc&order=tao_luc`)

      // Trần để một tệp to không đẩy hết chỗ của việc và bài học ra ngoài cửa
      // sổ ngữ cảnh. Cắt thì NÓI RÕ là đã cắt, đừng để model tưởng nó đọc hết
      // rồi kết luận trên nửa bảng.
      const TRAN_CHU = 40_000
      let conLai = TRAN_CHU
      const khoiTep = dsTep.map((t) => {
        if (!t.doc_duoc || !t.chu) {
          return `--- Tệp "${t.ten}": KHÔNG đọc được nội dung (PDF, Word, ảnh `
            + `chưa đọc được). Đừng đoán nội dung tệp này.`
        }
        if (conLai <= 0) return `--- Tệp "${t.ten}": bỏ qua vì đã hết chỗ.`
        const lay = t.chu.slice(0, conLai)
        const cat = lay.length < t.chu.length
        conLai -= lay.length
        return `--- Tệp "${t.ten}"${cat ? ' (CẮT BỚT, chưa phải toàn bộ)' : ''}:\n${lay}`
      }).join('\n\n')

      const dauVao =
        [
          `Việc: ${v.ten}`,
          v.mo_ta ? `Mô tả: ${v.mo_ta}` : '',
          `Tên miền: ${mien}`,
          khoiTep ? `\nTệp đính kèm của việc này:\n${khoiTep}` : '',
        ].filter(Boolean).join('\n') + '\n\nLàm bước này và nộp sản phẩm cuối cùng.'
      const heThong = loiHeThong(chuan, baiHoc, mien)

      const kq =
        cfg.ben === 'bo_chay'
          ? await chayBoChayRieng(
              cfg.diaChiChay!, cfg.khoaChay, heThong, dauVao, mien, v, chuan.ma)
          : cfg.ben === 'ask_chat'
            ? await chayAskChat(cfg.gocChat!, cfg.mkChat!, heThong, dauVao)
            : cfg.ben === 'claude'
              ? await chayClaude(cfg.kClaude!, heThong, dauVao, mien)
              : await chayOpenAI(cfg.kOpenAI!, heThong, dauVao, mien)

      const [nop] = await them<{ id: string }>('ket_qua_model', {
        viec_id: v.id, chuan_ma: chuan.ma, ben: cfg.ben, mo_hinh: kq.moHinh,
        dau_vao: dauVao, dau_ra: kq.dauRa, tien_trinh: kq.buoc,
        // Ghi công cho người được giao việc, không phải cho người bấm hay cho
        // lịch: bản ghi này là sản phẩm thuộc về việc của họ. Lịch chạy thì
        // không có ai, để null.
        nguoi_tao_id: v.nguoi_lam_id ?? nguoiGoiId,
      })

      await sua(`viec?id=eq.${v.id}`, {
        tu_agent: true, sua_luc: new Date().toISOString(),
      })
      await sua(`hang_doi_agent?id=eq.${d.id}`, {
        trang_thai: 'xong', ket_qua_id: nop?.id ?? null,
        xong_luc: new Date().toISOString(), loi: null,
      })
      xong.push(v.id)
    } catch (e) {
      await ghiHong(e instanceof Error ? e.message : String(e))
    }
  }

  return json({
    da_xep: soXep,
    da_chay: xong.length,
    hong: hong.length,
    chi_tiet_hong: hong,
    con_trong_hang_doi: Math.max(0, hang.length - xong.length - hong.length),
  })
}

// Chỉ mở máy chủ khi chạy trực tiếp. Bộ kiểm NHẬP module này để gọi xuLy()
// thẳng, và nếu Deno.serve chạy lúc nhập thì nó chiếm cổng rồi ném AddrInUse.
if (import.meta.main) Deno.serve(xuLy)

/**
 * Giao một việc cho model tự chạy, với công cụ thật.
 *
 * Vì sao phải có công cụ: chuẩn của công ty bắt "cột Bằng chứng chỉ được trích
 * nguyên văn dữ liệu công cụ đã trả TRONG LƯỢT NÀY", và Luật cứng cấm bịa số
 * liệu. Một model không có công cụ mà vẫn phải điền cột Bằng chứng thì chỉ còn
 * một cách là bịa — tức là vi phạm đúng điều chuẩn cấm. Nên hàm này cho model
 * tải trang thật, và bắt nó ghi "Chưa kiểm được" cho những gì không tải được.
 *
 * Ba công cụ chạy được bằng fetch: tai_trang, bon_bien_the, robots_sitemap.
 * PageSpeed và Google Search Console thì KHÔNG — cần khoá riêng. Mọi hạng mục
 * dựa vào hai thứ đó phải ra "Chưa kiểm được", và lời nhắc nói thẳng điều đó.
 */

import { doc, them, sua, coKhoaMayChu } from '../_shared/db.ts'
import { tomTatKetQua, type Buoc } from '../_shared/buoc.ts'
import { taiTrang, bonBienThe } from '../_shared/web.ts'
import {
  docMoHinh, docSanPham, docSoTai, docTienTrinh, docTon, kiemDiaChiChay,
} from '../_shared/railway.ts'
import { canCongCu, goiAskChat, NHAN_TRANG_THAI_CHAY } from '../_shared/askChat.ts'

import { CORS, traLoiPreflight } from '../_shared/cors.ts'
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), {
    status: s, headers: { ...CORS, 'Content-Type': 'application/json' },
  })

import {
  aiLamDuoc, chayAskChat, chayBoChayRieng, chayClaude, chayOpenAI, loiHeThong,
  type Chuan, type BaiHoc, type Viec,
} from '../_shared/chayModel.ts'
// docSub dùng bản chung ở aiDangGoi.ts, không giữ bản riêng: hai bản giải mã
// JWT thì sớm muộn chỉ một bản được vá.
import { docSub } from '../_shared/aiDangGoi.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return traLoiPreflight(req)
  if (req.method !== 'POST') return json({ loi: 'Chỉ nhận POST.' }, 405)

  const auth = req.headers.get('Authorization') ?? ''
  if (!auth.toLowerCase().startsWith('bearer ')) return json({ loi: 'Thiếu quyền.' }, 401)
  if (!coKhoaMayChu) return json({ loi: 'Thiếu khoá máy chủ của Supabase.' }, 503)

  const ep = (Deno.env.get('NHA_CUNG_CAP') ?? '').toLowerCase()
  const kClaude = Deno.env.get('ANTHROPIC_API_KEY')
  const kOpenAI = Deno.env.get('OPENAI_API_KEY')
  const diaChiChay = Deno.env.get('BO_CHAY_URL')
  const khoaChay = Deno.env.get('BO_CHAY_KHOA')
  const gocChat = Deno.env.get('ASK_CHAT_URL')
  const mkChat = Deno.env.get('ASK_CHAT_MAT_KHAU')
  const coChat = !!(gocChat && mkChat)
  // Có bộ chạy riêng thì nó thắng: người quản trị đã cố ý dựng máy chủ đó.
  // Còn lại mặc định ưu tiên OpenAI — Claude để dành cho việc soi bài ở Kaizen,
  // nên nếu có cả hai thì việc nặng chạy bằng bên rẻ hơn.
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
  if (!ben) {
    return json({ loi: 'Chưa có khoá model. Chạy ./supabase/dat-khoa.sh.', chua_cau_hinh: true }, 503)
  }
  if (ben === 'bo_chay' && !diaChiChay) {
    return json({
      loi: 'Đã chọn bộ chạy riêng nhưng chưa đặt BO_CHAY_URL.', chua_cau_hinh: true,
    }, 503)
  }
  if (ben === 'ask_chat' && !coChat) {
    return json({
      loi: 'Đã chọn dịch vụ chat nhưng thiếu ASK_CHAT_URL hoặc ASK_CHAT_MAT_KHAU.',
      chua_cau_hinh: true,
    }, 503)
  }

  let than: { viec_id?: string; ten_mien?: string; dau_vao?: string }
  try { than = await req.json() } catch { return json({ loi: 'Thân yêu cầu không phải JSON.' }, 400) }
  const viecId = String(than.viec_id ?? '')
  const mien = String(than.ten_mien ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  if (!/^[0-9a-f-]{36}$/.test(viecId)) return json({ loi: 'Thiếu viec_id.' }, 400)
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(mien)) {
    return json({ loi: 'Thiếu hoặc sai tên miền của dự án.' }, 400)
  }

  // Đọc việc DƯỚI QUYỀN NGƯỜI GỌI: RLS quyết định họ có thấy việc này không.
  // Hàm chạy bằng khoá máy chủ nên nếu đọc bằng khoá đó thì ai cũng chạy được
  // việc của người khác.
  const rV = await fetch(
    `${Deno.env.get('SUPABASE_URL')}/rest/v1/viec?id=eq.${viecId}` +
      `&select=id,ten,mo_ta,chuan_ma,nguoi_lam_id,du_an_id`,
    { headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '', authorization: auth } },
  )
  const dsV = rV.ok ? await rV.json() : []
  const viec: Viec | undefined = Array.isArray(dsV) ? dsV[0] : undefined
  if (!viec) return json({ loi: 'Không thấy việc này, hoặc bạn không có quyền xem.' }, 403)

  // Lấy ĐÚNG người gọi, không phải người đầu bảng. Trước đây chỗ này đọc cả
  // bảng nguoi rồi .find(x => x.vai_tro) — mà RLS cho thấy nhiều người, nên nó
  // lấy nhầm hàng đầu tiên: một tài khoản Chỉ xem vẫn chạy được model dưới vai
  // của quản trị. Nay đọc sub trong JWT rồi lọc đúng hàng đó.
  //
  // Giải mã sub mà không tự kiểm chữ ký là an toàn ở đây: ngay sau đó hàm đọc
  // bảng nguoi BẰNG CHÍNH token ấy, và Supabase mới là nơi kiểm chữ ký — token
  // giả thì lệnh đọc trả 401, không ra được hàng nào.
  const sub = docSub(auth.slice(7).trim())
  if (!sub) return json({ loi: 'Không đọc được danh tính trong token.' }, 401)
  const rN = await fetch(
    `${Deno.env.get('SUPABASE_URL')}/rest/v1/nguoi?id=eq.${encodeURIComponent(sub)}` +
      `&select=id,vai_tro,dang_lam_viec`,
    { headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '', authorization: auth } },
  )
  const dsN = rN.ok ? await rN.json() : []
  const toi: { id: string; vai_tro: string; dang_lam_viec: boolean } | undefined =
    Array.isArray(dsN) ? dsN[0] : undefined
  if (!toi || toi.id !== sub) return json({ loi: 'Không xác định được bạn là ai.' }, 403)
  if (toi.dang_lam_viec === false) return json({ loi: 'Tài khoản đã nghỉ việc.' }, 403)

  // Chỉ xem thì không được tiêu token, kể cả khi vì lý do gì đó có việc gắn tên.
  const duocChay =
    toi.vai_tro === 'quan_tri' || toi.vai_tro === 'quan_ly' ||
    (toi.vai_tro === 'nhan_vien' && viec.nguoi_lam_id === toi.id)
  if (!duocChay) {
    return json({ loi: 'Chỉ người được giao việc, quản lý hoặc quản trị mới giao cho AI chạy.' }, 403)
  }

  if (!viec.chuan_ma) return json({ loi: 'Việc này chưa gắn bước chuẩn nào.' }, 400)
  const [chuan] = await doc<Chuan>(
    `chuan_skill?ma=eq.${viec.chuan_ma}&dang_dung=is.true&select=ma,ten,noi_dung`,
  )
  if (!chuan) return json({ loi: `Không thấy chuẩn ${viec.chuan_ma}.` }, 400)
  if (!aiLamDuoc(chuan.noi_dung)) {
    return json({ loi: `Bước "${chuan.ten}" không phải bước AI làm.` }, 400)
  }

  const baiHoc = await doc<BaiHoc>(
    `bai_hoc?chuan_ma=eq.${chuan.ma}&trang_thai=eq.dang_dung` +
      `&select=noi_dung,vi_du_sai,vi_du_dung&order=so_lan_gap.desc`,
  )

  const dauVao =
    [
      `Việc: ${viec.ten}`,
      viec.mo_ta ? `Mô tả: ${viec.mo_ta}` : '',
      `Tên miền: ${mien}`,
      than.dau_vao ? `\nNgười giao việc ghi thêm:\n${than.dau_vao}` : '',
    ]
      .filter(Boolean)
      .join('\n') + '\n\nLàm bước này và nộp sản phẩm cuối cùng.'

  const heThong = loiHeThong(chuan, baiHoc, mien)

  // Dịch vụ chat của công ty không gọi được công cụ. Bước đòi trích bằng chứng
  // từ dữ liệu công cụ mà chạy qua nó thì model chỉ còn cách bịa — đúng điều
  // Luật cứng cấm. Chặn ở đây, và nói rõ chạy bằng gì thì được.
  if (ben === 'ask_chat' && canCongCu(chuan.noi_dung)) {
    return json({
      loi:
        `Bước "${chuan.ten}" bắt trích bằng chứng từ dữ liệu công cụ, mà dịch vụ ` +
        `chat không mở được trang. Chạy bước này bằng OPENAI_API_KEY hoặc ` +
        `ANTHROPIC_API_KEY, hoặc bằng một bộ chạy có công cụ (BO_CHAY_URL).`,
      can_cong_cu: true,
    }, 422)
  }

  try {
    const kq =
      ben === 'bo_chay'
        ? await chayBoChayRieng(
            diaChiChay!, khoaChay, heThong, dauVao, mien, viec, chuan.ma)
        : ben === 'ask_chat'
          ? await chayAskChat(gocChat!, mkChat!, heThong, dauVao)
          : ben === 'claude'
            ? await chayClaude(kClaude!, heThong, dauVao, mien)
            : await chayOpenAI(kOpenAI!, heThong, dauVao, mien)

    const [nop] = await them<{ id: string }>('ket_qua_model', {
      viec_id: viec.id,
      chuan_ma: chuan.ma,
      ben,
      mo_hinh: kq.moHinh,
      dau_vao: dauVao,
      dau_ra: kq.dauRa,
      tien_trinh: kq.buoc,
      nguoi_tao_id: toi.id,
    })

    // CỐ Ý không đổi trang_thai. Trước đây chỗ này đặt 'cho_nguoi', và nó làm
    // hỏng chính việc người dùng vừa làm: ở màn "Việc của tôi" các việc chia
    // theo tab, nên việc lập tức nhảy sang tab "Cần tôi duyệt", bàn làm việc bị
    // dựng lại, và dòng báo "đã làm xong, tải N trang, tốn X token" biến mất
    // trước khi người ta kịp đọc. Người giao việc là người quyết khi nào việc
    // chuyển trạng thái; ở đây chỉ đánh dấu là có AI nhúng tay.
    await sua(`viec?id=eq.${viec.id}`, {
      tu_agent: true, sua_luc: new Date().toISOString(),
    })

    return json({
      ket_qua_id: nop?.id ?? null,
      ben, mo_hinh: kq.moHinh,
      so_lan_tai: kq.soTai, ton: kq.ton,
      dai: kq.dauRa.length,
      // Trả luôn tiến trình và sản phẩm, để chat hiện ngay được mà không phải
      // đọc lại bảng. Tiến trình bị cắt còn 24 bước cho khỏi phình.
      tien_trinh: kq.buoc.slice(0, 24),
      san_pham: kq.dauRa,
    })
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    console.error('lam-viec hỏng:', m)
    return json({ loi: m.slice(0, 300) }, 500)
  }
})

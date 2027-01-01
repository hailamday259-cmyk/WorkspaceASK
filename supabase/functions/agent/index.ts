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
 *
 * Phần gọi model nằm ở _shared/goiModel.ts, dùng chung với lượt soạn lịch
 * tự động — để chỉ có MỘT chỗ gọi model, và chỗ ấy bắt buộc kèm skill.
 */

import { xepLoaiBenh } from '../_shared/benhNhaCungCap.ts'
import { GIOI_HAN_CAU } from '../_shared/gioiHan.ts'

/** Trần cho khối ngữ cảnh. Giữ khớp TRAN_CHU bên client, cộng chỗ cho nhãn.
 *  Client cắt rồi, nhưng client là thứ sửa được nên máy chủ cắt lần nữa. */
const TRAN_NGU_CANH = 12_000
import { goiModel, lietKeModel } from '../_shared/goiModel.ts'

import { CORS, traLoiPreflight } from '../_shared/cors.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })

/* --------------------------------------------------------------- vào */

// Tách hàm xử lý ra để bộ kiểm gọi thẳng được. Trước đây Deno.serve nằm
// trần, nên import tệp này là dựng luôn máy chủ ở cổng 8000 và không có
// cách nào thử một yêu cầu mà không qua mạng.
export async function xuLy(req: Request): Promise<Response> {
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
  // Bên MẶC ĐỊNH, khi câu không nói rõ. Chọn một model trong ô chọn thì
  // thân yêu cầu mang theo `nha` của chính model ấy và đè lên giá trị này —
  // xem chỗ ghi đè bên dưới.
  let ben =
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
  // Khối dữ liệu thật client đọc được DƯỚI QUYỀN CỦA CHÍNH NGƯỜI DÙNG rồi
  // gửi lên, để model đối chiếu. Cố ý không tự đọc ở đây: hàm này chạy bằng
  // khoá riêng của nó, tự đọc là vượt qua RLS và gửi cho model cả dữ liệu
  // người gọi không có quyền xem.
  let nguCanh = ''
  let lietKe = false, moHinhChon = ''
  // Mã các skill mà client ĐÃ ghép tiêu chí vào `cau`. Chỉ để ghi lại và
  // trả về cho người dùng thấy, không dùng để tra kho ở đây: kho phải đọc
  // dưới quyền của chính người dùng, không phải quyền của hàm này.
  let maChuan: string[] = []
  // Bên mà người dùng chọn cùng với model, từ ô chọn model.
  let nhaChon = ''
  try {
    const b = await req.json()
    cau = typeof b.cau === 'string' ? b.cau.trim() : ''
    homNay = typeof b.hom_nay === 'string' ? b.hom_nay : ''
    boiCanh = b.boi_canh ?? null
    nguCanh = typeof b.ngu_canh === 'string' ? b.ngu_canh.slice(0, TRAN_NGU_CANH) : ''
    lietKe = b.liet_ke_model === true
    moHinhChon = typeof b.mo_hinh === 'string' ? b.mo_hinh.trim() : ''
    maChuan = Array.isArray(b.chuan_ma)
      ? b.chuan_ma.filter((x: unknown) => typeof x === 'string').slice(0, 20)
      : []
    nhaChon = typeof b.nha === 'string' ? b.nha.trim().toLowerCase() : ''
  } catch {
    return json({ loi: 'Thân yêu cầu không phải JSON hợp lệ.' }, 400)
  }

  // Model và bên phải đi liền nhau. Ô chọn giờ liệt kê model của MỌI bên có
  // khoá, nên người dùng chọn được "gemini-2.5-pro" trong khi bên mặc định
  // là OpenAI. Gửi tên đó sang OpenAI thì nhận 404 "model không tồn tại" —
  // nghe như khoá hỏng, trong khi thật ra chỉ là gửi nhầm cửa.
  if (nhaChon && nhaChon !== ben) {
    const coKhoa: Record<string, boolean> = {
      claude: !!kClaude, openai: !!kOpenAI, gemini: !!kGemini, ask_chat: coChat,
    }
    if (!coKhoa[nhaChon]) {
      return json({ loi: `Chưa cấu hình khoá cho bên ${nhaChon}.` }, 503)
    }
    ben = nhaChon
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
    (nguCanh ? `${nguCanh}\n` : '') +
    `Câu của người dùng: `

  try {
    const kq = await goiModel({
      ben, cau, nhacNho, moHinh: moHinhChon,
      // Client đã ghép tiêu chí skill vào `cau` trước khi gửi (xem
      // ChatAgent.tsx: nó tra kho, chọn skill mặc định theo tác vụ, rồi
      // dựng khối tiêu chí). Nên ở đây truyền mảng rỗng, KHÔNG phải
      // KHONG_CO_CHUAN: đường này CÓ skill, chỉ là skill đến từ client —
      // nó phải đọc kho dưới quyền người dùng, không phải quyền hàm này.
      chuan: [],
      khoa: { claude: kClaude, openai: kOpenAI, gemini: kGemini },
      chat: coChat ? { goc: gocChat!, matKhau: mkChat! } : undefined,
    })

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
      chuan_da_dung: maChuan,
    })
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    if (m === 'TU_CHOI') return json({ loi: 'Yêu cầu bị từ chối vì lý do an toàn.' }, 422)
    if (m === 'KHONG_KHOP_LUOC_DO') {
      return json({ loi: 'Không dựng được kết quả đúng khuôn. Thử nói lại ngắn hơn.' }, 422)
    }
    // Hết chỗ viết. Với Gemini 2.5 thì token SUY NGHĨ cũng tính vào trần,
    // nên tệp đính kèm dài làm nó nghĩ hết trần rồi trả về rỗng. Nói đúng
    // việc cần làm, đừng bảo "thử lại sau" — thử lại y hệt thì hỏng y hệt.
    if (m === 'CAT_GIUA_CHUNG') {
      return json({
        loi: `${ben === 'gemini' ? 'Gemini' : 'Model'} hết chỗ viết trước khi trả lời xong`
          + (cau.length > 20_000
            ? ` — câu kèm tệp đang ${cau.length.toLocaleString('vi-VN')} ký tự, khá dài.`
              + ' Gửi tệp nhỏ hơn, hoặc tách làm hai ba lượt.'
            : '. Thử nói lại ngắn hơn, hoặc chia làm nhiều lượt.'),
      }, 422)
    }
    if (m === 'RONG') {
      return json({
        loi: `${ben === 'gemini' ? 'Gemini' : 'Model'} trả lời rỗng — gọi được, có tính tiền,`
          + ' nhưng không ra nội dung nào. Thử lại một lần; vẫn rỗng thì đổi model khác.',
      }, 502)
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
}

// Bộ kiểm IMPORT tệp này, nên chỉ dựng máy chủ khi chạy thẳng.
if (import.meta.main) Deno.serve(xuLy)

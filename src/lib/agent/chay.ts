/**
 * Điều phối agent: câu chat → ý định → việc → bộ xếp lịch → đề xuất chờ duyệt.
 *
 * Không bước nào ghi thẳng vào bảng viec. Agent dừng ở đề xuất; người duyệt
 * quyết định. Đây là điểm mấu chốt của cả thiết kế: một câu gõ vội lúc 11 giờ
 * đêm không được phép đảo lịch của cả phòng.
 */

import { db, coSupabase } from '../supabase'
import type { Nguoi, DuAn, Viec } from '../database.types'
import { docCau } from './docTiengViet'
import { viCo } from './viCo'
import { locTheoTen } from './khopTen'
import { gomHoiLai, gomTenDuAnMoi, khoaTen, maTuTenDuAn } from './maDuAn'
import { docKhoangTuan } from './khoangTuan'
import {
  kiemYDinh, type KetQuaHieu, type YDinhGiaoAi, type YDinhSoanKeHoach,
  type YDinhTaoViec,
} from './yDinh'
import { lapLich, taoDeXuatTuLich, type KetQuaLap } from '../lapLich'
import { xepLich, type ViecCanXep } from '../scheduler'
import type { Ngay } from '../ngay'
import { traiViec } from './traiNgay'
import { layNguCanh } from './layNguCanh'
import { timTrung, type CoTrung, type ViecDaCo } from './trungViec'

const homNay = (): Ngay => new Date().toISOString().slice(0, 10)

/* --------------------------------------------- khớp việc để giao cho AI */

/**
 * Tìm việc người dùng vừa nhắc tên, rồi xem có giao cho model được không.
 *
 * Khớp tên là nơi dễ gây hại nếu làm ẩu: giao nhầm việc nghĩa là model chạy
 * trên một dự án khác. Nên ở đây chỉ nhận khi khớp đủ rõ, và khi có nhiều việc
 * cùng khớp thì từ chối chứ không tự chọn.
 */
export async function khopViecDeGiao(y: YDinhGiaoAi): Promise<GiaoAiCanChay | null> {
  if (!coSupabase) return null
  const s = db()
  const { data } = await s
    .from('viec')
    .select('id, ten, chuan_ma, trang_thai')
    .neq('trang_thai', 'huy')
    .limit(400)
  const ds = (data ?? []) as Pick<Viec, 'id' | 'ten' | 'chuan_ma' | 'trang_thai'>[]
  const khop = locTheoTen(ds, y.ten)
  if (khop.length !== 1) return null

  const v = khop[0]
  let vuong: string | null = null
  if (!v.chuan_ma) vuong = 'Việc chưa gắn bước chuẩn nào, nên chưa có tiêu chí để model làm theo.'
  else if (!y.ten_mien) vuong = 'Chưa biết làm trên tên miền nào. Nhắn lại kèm tên miền.'

  return {
    viecId: v.id,
    tenViec: v.ten,
    tenMien: y.ten_mien ?? null,
    chuanMa: v.chuan_ma,
    canChay: vuong === null,
    vuong,
  }
}

/* ------------------------------------------------------------- hiểu câu */

/**
 * Hiểu câu: thử Edge Function (Claude) trước, lui về parser luật nếu không
 * gọi được. Lui về chứ KHÔNG im lặng bỏ qua — kết quả luôn ghi rõ nguồn, và
 * giao diện hiện cho người dùng biết câu được hiểu bằng cách nào.
 */
/**
 * Điền khoảng thời gian cho các việc mà model không tính ra ngày.
 *
 * Model hay bỏ trống tu_ngay/den_ngay khi người dùng nói "tuần đầu tháng 12"
 * — nó không biết hôm nay là ngày nào, và tuần đầu của tháng là tuần nào.
 * Bộ luật ở đây tính được, nên tính hộ.
 *
 * CHỈ ĐIỀN KHI CÒN TRỐNG. Model đã nói ngày thì tin model: người dùng có
 * thể đã ghi ngày cụ thể trong câu, mà mình đè lên là sai ý họ.
 */
function themKhoangTuTuan(kq: KetQuaHieu, cau: string, nay: string): KetQuaHieu {
  const k = docKhoangTuan(cau, nay)
  if (!k) return kq
  return {
    ...kq,
    yDinh: kq.yDinh.map((y) =>
      y.loai === 'tao_viec' && !y.tu_ngay && !y.den_ngay && !y.han
        ? { ...y, tu_ngay: k.tu_ngay as YDinhTaoViec['tu_ngay'],
            den_ngay: k.den_ngay as YDinhTaoViec['den_ngay'] }
        : y,
    ),
  }
}

export async function hieuCau(
  cau: string, coTep = false, epMoHinh = '', epNha = '',
): Promise<KetQuaHieu & { canhBao?: string }> {
  const nay = homNay()
  const duPhong = () => themKhoangTuTuan(docCau(cau, nay, coTep), cau, nay)

  if (!coSupabase) return duPhong()

  // Đọc ngữ cảnh TRƯỚC khi hỏi model. Hỏng thì trả chuỗi rỗng, không ném:
  // ngữ cảnh làm câu trả lời tốt hơn chứ không phải điều kiện để chat chạy.
  const nguCanh = await layNguCanh(cau)

  try {
    const s = db()
    const { data, error } = await s.functions.invoke('agent', {
      // epMoHinh rỗng thì hàm agent dùng model mặc định của nó. Không gửi
      // chuỗi rỗng lên, kẻo nhà cung cấp hiểu là tên model rỗng.
      //
      // epNha phải đi cùng epMoHinh: ô chọn giờ liệt kê model của mọi bên có
      // khoá, nên chọn một model Gemini trong khi bên mặc định là OpenAI là
      // chuyện thường. Thiếu vế bên thì tên model đi nhầm cửa và nhận 404.
      body: {
        cau, hom_nay: nay,
        // Khối dữ liệu thật để model ĐỐI CHIẾU. Rỗng thì không gửi khoá —
        // gửi chuỗi rỗng lên chỉ tốn chỗ trong lời nhắc.
        ...(nguCanh ? { ngu_canh: nguCanh } : {}),
        ...(epMoHinh ? { mo_hinh: epMoHinh } : {}),
        ...(epMoHinh && epNha ? { nha: epNha } : {}),
      },
    })
    // supabase-js gói lỗi HTTP thành một câu duy nhất: "Edge Function returned
    // a non-2xx status code". 404 (chưa deploy) và 503 (deploy rồi nhưng thiếu
    // khoá) đọc ra y hệt nhau, mà hai bệnh ấy chữa khác hẳn. Mở Response ra
    // lấy mã số và lời hàm tự khai.
    if (error) throw await moLoi(error)

    const d = data as {
      tom_tat?: string; y_dinh?: unknown; ben?: string
      han_muc?: Record<string, string>; mo_hinh?: string
    }
    const yDinh = kiemYDinh(d.y_dinh)
    if (!yDinh.length) {
      // Tới được model, chỉ là model không rút ra ý định. Đường dây vẫn thông,
      // nên toiModel là true dù nguon lui về 'luat'.
      return {
        ...duPhong(),
        canhBao: 'Mô hình không hiểu được câu, đã dùng luật thay.',
        toiModel: true, moHinh: d.mo_hinh,
      }
    }
    return {
      ...themKhoangTuTuan({ yDinh, tomTat: '', nguon: 'llm' }, cau, nay),
      tomTat: d.tom_tat?.trim() || 'Đã hiểu yêu cầu.',
      nguon: 'llm',
      ben: d.ben,
      hanMuc: d.han_muc,
      moHinh: d.mo_hinh,
      toiModel: true,
    }
  } catch (e) {
    // Lui về luật, và NÓI ĐÚNG LỖI THẬT. Bản cũ lỗi gì cũng ghi "chưa cấu hình
    // khoá API": hàm agent chưa deploy, mất mạng, hết hạn mức, CORS — tất cả
    // đều hiện một câu đó. Người đọc đi chèn khoá, chèn xong vẫn y nguyên, mà
    // không biết là mình chữa nhầm bệnh.
    return { ...duPhong(), canhBao: viCo(e) }
  }
}



/**
 * Bóc Response mà supabase-js đính kèm trong lỗi, để biết mã số thật.
 *
 * Không bóc thì mọi lỗi HTTP đều là một câu tiếng Anh như nhau, và lời khuyên
 * đưa ra chỉ là đoán.
 */
async function moLoi(e: unknown): Promise<Error> {
  const ctx = (e as { context?: unknown })?.context
  if (!(ctx instanceof Response)) return e instanceof Error ? e : new Error(String(e))
  let khai = ''
  try {
    const o = JSON.parse(await ctx.clone().text()) as Record<string, unknown>
    if (o.chua_cau_hinh) khai = ' chua_cau_hinh'
    if (typeof o.loi === 'string') khai += ` ${o.loi}`
  } catch { /* không phải JSON thì thôi */ }
  return new Error(`${ctx.status}${khai}`)
}

/* ------------------------------------------------------- khớp tên với DB */

// [đĐ] chứ không chỉ [đ]: NFD KHÔNG tách Đ hoa, và toLowerCase chạy SAU,
// nên bản cũ biến "Đặt guest post" thành "đat guest post" — người dùng gõ
// "dat guest post" không bao giờ khớp. Dính mọi tên mở đầu bằng Đ: Đông,
// Đà Nẵng, Đức, Đặt báo PR, Đăng bài.
const chuan = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().replace(/\s+/g, ' ').trim()

/** Khớp tên người dùng gõ với bản ghi thật. Không chắc thì trả null. */
function khop<T extends { id: string }>(
  ten: string | null | undefined,
  ds: T[],
  lay: (x: T) => string[],
): T | null {
  if (!ten) return null
  const t = chuan(ten)
  if (!t) return null
  const diem = ds
    .map((x) => {
      const cac = lay(x).map(chuan).filter(Boolean)
      if (cac.includes(t)) return { x, d: 3 }
      if (cac.some((c) => c.startsWith(t) || t.startsWith(c))) return { x, d: 2 }
      if (cac.some((c) => c.includes(t) || t.includes(c))) return { x, d: 1 }
      return { x, d: 0 }
    })
    .filter((r) => r.d > 0)
    .sort((a, b) => b.d - a.d)
  if (!diem.length) return null
  // Hai bản ghi khớp ngang nhau thì không đoán — để người dùng nói rõ hơn.
  if (diem.length > 1 && diem[0].d === diem[1].d) return null
  return diem[0].x
}

/* -------------------------------------------------------------- kết quả */

export interface DuAnMoiTuChat {
  /** Tên nguyên văn người dùng viết. */
  ten: string
  /** Mã đề xuất, đã tránh trùng với mã đang có. */
  ma: string
}

/**
 * Giờ mặc định khi không biết việc mất bao lâu.
 *
 * Hai giờ là nửa buổi: đủ để lịch không vỡ, và đủ nhỏ để người duyệt thấy
 * ngay là mình cần sửa. Không lấy số lớn, vì một con số lớn nhìn như đã
 * được cân nhắc.
 */
export const GIO_TAM_TINH = 2

export interface ViecMoiTuChat {
  ten: string
  du_an_id: string | null
  /**
   * Tên dự án CHƯA CÓ trong CSDL mà việc này thuộc về.
   *
   * Lúc dựng đề xuất thì dự án chưa tồn tại nên chưa có id. Nối bằng tên,
   * rồi ganVaoLich tạo dự án trước, lấy id thật, mới ghi việc.
   */
  du_an_ten_moi?: string | null
  nguoi_lam_id: string | null
  gio_uoc: number
  /** Giờ do app tạm tính, không phải người dùng nói hay bảng định mức. */
  gio_tam_tinh?: boolean
  han: Ngay | null
  uu_tien: number
  /**
   * Nhóm định mức của việc, để Bảng việc gom theo nhóm.
   *
   * Trước đây chỗ này bỏ trống: app TRA được định mức theo tên việc để lấy
   * giờ, rồi vứt luôn id đi. Hậu quả là mọi việc AI tạo đều rơi vào "Chưa
   * phân nhóm" — bảng 71 việc thành một danh sách phẳng, dù app đã biết
   * từng việc thuộc nhóm nào.
   */
  dinh_muc_id?: string | null
  /** Nhãn giai đoạn, chỉ với việc đến từ một kế hoạch. */
  giai_doan?: string | null
  /** Việc đang có mà việc này trùng tên. Cảnh báo, KHÔNG tự bỏ. */
  trung?: CoTrung | null
}

export interface KetQuaChay {
  tomTat: string
  nguon: 'luat' | 'llm'
  ben?: string
  /** Model đã trả lời, để dòng trạng thái nói rõ chứ không nói chung chung. */
  moHinh?: string
  /** Hàm agent có trả lời hay không, kể cả khi nó không hiểu được câu. */
  toiModel?: boolean
  canhBao?: string
  /** Câu hỏi lại người dùng khi thiếu dữ kiện; có cái này thì chưa làm gì cả. */
  hoiLai: string[]
  /** Việc sẽ được tạo, chờ người xác nhận. Chưa ghi vào DB. */
  viecMoi: ViecMoiTuChat[]
  /** Dự án chưa có, sẽ tạo cùng lúc với việc. Chưa ghi vào DB. */
  duAnMoi: DuAnMoiTuChat[]
  /** Có cần xếp lại lịch sau khi tạo việc không. */
  xepLai: boolean
  /** Ngày nghỉ sẽ ghi, nếu người dùng báo nghỉ. */
  baoNghi: { tu_ngay: Ngay; den_ngay: Ngay; ly_do: string | null }[]
  /** Lịch thử, để người dùng xem trước khi gửi duyệt. */
  lichThu?: KetQuaLap
  /** Việc người dùng muốn giao cho AI chạy, đã khớp với bảng viec. */
  giaoAi: GiaoAiCanChay[]
}

/**
 * Một việc đã khớp được trong CSDL và sẵn sàng giao cho model.
 *
 * `canChay` false nghĩa là còn thiếu gì đó (chưa gắn bước chuẩn, bước này
 * người làm chứ không phải AI, thiếu tên miền). Giao diện đọc `vuong` để nói
 * rõ vướng chỗ nào, thay vì hiện một cái nút bấm vào là lỗi.
 */
export interface GiaoAiCanChay {
  viecId: string
  tenViec: string
  tenMien: string | null
  chuanMa: string | null
  canChay: boolean
  vuong: string | null
}

/**
 * Dựng việc từ ý định, khớp với dữ liệu thật, rồi chạy thử bộ xếp lịch.
 * Chưa ghi gì vào DB — tất cả còn trong trình duyệt.
 */
export async function chayYDinh(
  hieu: KetQuaHieu & { canhBao?: string },
  toiId: string,
): Promise<KetQuaChay> {
  const kq: KetQuaChay = {
    tomTat: hieu.tomTat,
    nguon: hieu.nguon,
    ben: hieu.ben,
    moHinh: hieu.moHinh,
    toiModel: hieu.toiModel,
    canhBao: hieu.canhBao,
    hoiLai: [],
    duAnMoi: [],
    viecMoi: [],
    xepLai: false,
    baoNghi: [],
    giaoAi: [],
  }

  const khongHieu = hieu.yDinh.filter((y) => y.loai === 'khong_hieu')
  for (const y of khongHieu) kq.hoiLai.push(y.ly_do)

  // Kế hoạch đi CHUNG đường dựng việc với tao_viec: cùng tra dự án, cùng tra
  // định mức, cùng trải ngày. Chỉ khác ở ba chỗ xử lý riêng bên dưới (bắt
  // buộc có dự án, giữ nhãn giai đoạn, dò trùng Bảng việc).
  const taoViec = hieu.yDinh.filter(
    (y): y is YDinhTaoViec | YDinhSoanKeHoach =>
      y.loai === 'tao_viec' || y.loai === 'soan_ke_hoach')
  const coKeHoach = taoViec.some((y) => y.loai === 'soan_ke_hoach')
  const coXepLai = hieu.yDinh.some((y) => y.loai === 'xep_lai_lich')
  const nghi = hieu.yDinh.filter((y) => y.loai === 'bao_nghi')
  const giao = hieu.yDinh.filter((y): y is YDinhGiaoAi => y.loai === 'giao_ai')

  for (const y of giao) {
    const g = await khopViecDeGiao(y)
    if (g) kq.giaoAi.push(g)
    else kq.hoiLai.push(`Không tìm thấy việc nào tên gần giống "${y.ten}".`)
  }

  for (const y of nghi) {
    kq.baoNghi.push({ tu_ngay: y.tu_ngay, den_ngay: y.den_ngay, ly_do: y.ly_do ?? null })
  }

  if (!taoViec.length && !coXepLai && !nghi.length) return kq
  if (!coSupabase) {
    kq.hoiLai.push('Chưa nối Supabase nên không tra được dự án, định mức và quỹ giờ.')
    return kq
  }

  const s = db()
  const [rNguoi, rDuAn, rDinhMuc] = await Promise.all([
    s.from('nguoi').select('*').eq('dang_lam_viec', true),
    s.from('du_an').select('*').eq('dang_chay', true),
    s.from('dinh_muc_viec').select('*'),
  ])
  const dsNguoi = (rNguoi.data ?? []) as Nguoi[]
  const dsDuAn = (rDuAn.data ?? []) as DuAn[]
  const dsDinhMuc = rDinhMuc.data ?? []

  // Việc đang mở của từng dự án, để dò trùng. Chỉ đọc khi thật sự có kế
  // hoạch: một câu "tạo 2 việc" không cần quét cả Bảng việc.
  const viecDaCo = new Map<string, ViecDaCo[]>()
  if (coKeHoach) {
    const r = await s.from('viec')
      .select('ten,trang_thai,han,du_an_id')
      .in('trang_thai', ['chua_lam', 'dang_lam', 'ai_dang_chay', 'cho_nguoi', 'dang_dung'])
      .limit(2000)
    for (const v of (r.data ?? []) as
         { ten: string; trang_thai: string; han: string | null; du_an_id: string | null }[]) {
      if (!v.du_an_id) continue
      const d = viecDaCo.get(v.du_an_id) ?? []
      d.push({ ten: v.ten, trang_thai: v.trang_thai, han: v.han })
      viecDaCo.set(v.du_an_id, d)
    }
  }

  const canTaoDuAn: string[] = []
  /** khoảng "tu|den" → chỉ số các việc trong kq.viecMoi thuộc khoảng đó. */
  const choTrai = new Map<string, number[]>()

  for (const y of taoViec) {
    const duAn = khop(y.du_an, dsDuAn, (d) => [d.ten, d.ma])
    // Dự án chưa có thì ĐỀ XUẤT TẠO, chứ không chặn lại. Bản cũ đẩy ra một
    // dòng "Không tìm thấy dự án" cho MỖI việc, nên hỏi một câu bốn dự án là
    // màn hình đầy mười mấy dòng y hệt nhau mà chẳng làm được gì.
    // Vẫn KHÔNG tự ghi: dự án mới nằm trong khối chờ người dùng xác nhận.
    // Kế hoạch KHÔNG có dự án thì dừng việc ấy lại, không tạo lửng lơ. Một
    // kế hoạch không gắn dự án thì không đối chiếu được với Bảng việc, không
    // gắn được mục tiêu, và người duyệt không biết nó thuộc về đâu.
    if (y.loai === 'soan_ke_hoach' && !y.du_an) {
      kq.hoiLai.push('Kế hoạch này chưa rõ thuộc dự án nào. Nhắc tên dự án '
        + 'trong câu, ví dụ «soạn kế hoạch cho dự án A theo tệp đính kèm».')
      continue
    }

    let tenDuAnMoi: string | null = null
    if (y.du_an && !duAn) {
      tenDuAnMoi = y.du_an.trim()
      canTaoDuAn.push(tenDuAnMoi)
    }

    const nguoi = khop(y.nguoi, dsNguoi, (n) => [n.ho_ten, n.email.split('@')[0]])
    if (y.nguoi && !nguoi) {
      kq.hoiLai.push(`Không rõ «${y.nguoi}» là ai, hoặc có nhiều người trùng tên.`)
      continue
    }

    // Giờ: người dùng nói → định mức theo tên việc → chịu, hỏi lại.
    let gio = y.gio_uoc ?? 0
    // Tra định mức DÙ ĐÃ BIẾT GIỜ: người dùng nói giờ không có nghĩa là việc
    // không thuộc nhóm nào, mà nhóm mới là thứ Bảng việc dùng để gom dòng.
    const dm = khop(y.ten, dsDinhMuc as { id: string; ten: string; ma: string }[],
      (d) => [d.ten, d.ma])
    if (!gio && dm) gio = Number((dm as unknown as { gio_uoc: number }).gio_uoc)
    // Không biết giờ thì TẠM TÍNH, chứ KHÔNG bỏ việc.
    //
    // Bản cũ bỏ hẳn việc rồi đẩy ra một dòng "Chưa biết mất bao nhiêu giờ".
    // Bảng định mức đang trống, nên dán một kế hoạch 15 việc vào chat là ra
    // 15 dòng than và 0 việc — người dùng chẳng làm được gì với cái đó.
    //
    // Tạm tính KHÔNG phải là bịa lén: con số hiện rõ trong khối xác nhận,
    // kèm chữ "tạm tính", và chưa ghi gì cho tới khi người dùng bấm duyệt.
    // Họ sửa được trước khi duyệt, và sửa được sau ở Bảng việc.
    const tamTinh = !gio
    if (tamTinh) gio = GIO_TAM_TINH

    // Có khoảng thời gian thì TRẢI việc ra các ngày làm việc trong khoảng.
    // Không trải thì cả chục việc rơi vào đúng một ngày, nhìn bảng việc thấy
    // một cột dồn cục còn cả hai tuần trống — đúng thứ người dùng không muốn
    // khi nói "tạo task trong 2 tuần của tháng 1".
    // Việc có khoảng thì CHƯA đặt ngày ở đây — ghi lại khoảng rồi trải
    // CHUNG CẢ LÔ sau vòng lặp.
    //
    // Trải từng ý định riêng là sai: một kế hoạch 15 việc thường về thành
    // 15 ý định, mỗi ý định một việc. Trải riêng thì việc nào cũng là
    // "việc thứ nhất của khoảng" nên cùng rơi vào ngày đầu tuần, còn bốn
    // ngày sau trống trơn — đúng thứ người dùng không muốn.
    const han: (string | null)[] = Array(y.so_luong).fill(y.han ?? null)
    const khoang = y.tu_ngay && y.den_ngay ? `${y.tu_ngay}|${y.den_ngay}` : null

    for (let i = 0; i < y.so_luong; i++) {
      kq.viecMoi.push({
        ten: y.so_luong > 1 ? `${y.ten} (${i + 1}/${y.so_luong})` : y.ten,
        du_an_id: duAn?.id ?? null,
        du_an_ten_moi: tenDuAnMoi,
        nguoi_lam_id: nguoi?.id ?? null,
        gio_uoc: gio,
        gio_tam_tinh: tamTinh,
        dinh_muc_id: dm?.id ?? null,
        han: han[i] ?? null,
        uu_tien: y.uu_tien ?? 3,
        giai_doan: y.loai === 'soan_ke_hoach' ? (y.giai_doan ?? null) : null,
        // Chỉ dò trùng trong ĐÚNG dự án ấy: cùng một tên việc ở hai dự án
        // khác nhau là hai việc thật, cảnh báo ở đó là cảnh báo sai.
        trung: y.loai === 'soan_ke_hoach' && duAn
          ? timTrung(y.ten, viecDaCo.get(duAn.id) ?? [])
          : null,
      })
      if (khoang) {
        const d = choTrai.get(khoang) ?? []
        d.push(kq.viecMoi.length - 1)
        choTrai.set(khoang, d)
      }
    }
  }

  // Trải mỗi khoảng một lần, cho TẤT CẢ việc thuộc khoảng đó.
  for (const [khoang, chiSo] of choTrai) {
    const [tu, den] = khoang.split('|')
    const trai = traiViec(chiSo.length, tu as Ngay, den as Ngay)
    if ('loi' in trai) { kq.hoiLai.push(trai.loi); continue }
    chiSo.forEach((v, i) => { kq.viecMoi[v].han = trai[i] as Ngay })
  }

  // Gộp tên trùng rồi mới đặt mã, để "Dự án A" nhắc ba lần chỉ ra một dự án.
  const maDaCo = dsDuAn.map((d) => d.ma)
  for (const ten of gomTenDuAnMoi(canTaoDuAn)) {
    const ma = maTuTenDuAn(ten, [...maDaCo, ...kq.duAnMoi.map((d) => d.ma)])
    if (!ma) {
      kq.hoiLai.push(`Không đặt được mã dự án từ tên «${ten}». Đặt tên khác, `
        + 'hoặc tạo dự án ở màn Khách hàng rồi nhắc lại.')
      continue
    }
    kq.duAnMoi.push({ ten, ma })
  }

  // Bỏ dòng hỏi lại trùng nhau: mười việc cùng vướng một chuyện thì nói một lần.
  kq.hoiLai = gomHoiLai(kq.hoiLai)

  kq.xepLai = coXepLai || kq.viecMoi.length > 0

  // Chạy thử lịch để người dùng thấy trước hậu quả, kể cả cảnh báo quá tải.
  if (kq.xepLai) {
    try {
      const nen = await lapLich({})
      if (kq.viecMoi.length) {
        // Việc mới chưa có trong DB nên không nằm trong lapLich; ghép vào đây
        // bằng cách chạy lại bộ xếp lịch với cả hai nhóm.
        const them: ViecCanXep[] = kq.viecMoi.map((v, i) => ({
          khoa: `moi-${i}`,
          ten: v.ten,
          gio_uoc: v.gio_uoc,
          nguoi_lam_id: v.nguoi_lam_id ?? toiId,
          uu_tien: v.uu_tien,
          han_mong_muon: v.han,
          du_an_id: v.du_an_id,
        }))
        const cu: ViecCanXep[] = nen.viec
          .filter((x) => !x.treo)
          .map((x) => ({
            khoa: x.khoa,
            ten: x.ten,
            gio_uoc: x.gio_uoc,
            nguoi_lam_id: x.nguoi_lam_id,
            uu_tien: x.uu_tien,
            han_mong_muon: x.han,
            du_an_id: x.du_an_id,
          }))
        const gop = xepLich([...cu, ...them], {
          batDau: homNay(),
          nguoi: dsNguoi
            .filter((n) => n.vai_tro !== 'chi_xem')
            .map((n) => ({ id: n.id, ho_ten: n.ho_ten, quy_gio_ngay: Number(n.quy_gio_ngay) })),
        })
        kq.lichThu = { ...gop, tenNguoi: nen.tenNguoi, tenDuAn: nen.tenDuAn }
      } else {
        kq.lichThu = nen
      }
    } catch (e) {
      kq.hoiLai.push(e instanceof Error ? e.message : 'Không chạy thử được lịch.')
    }
  }

  return kq
}

/**
 * Người dùng gật đầu: ghi việc mới, ghi ngày nghỉ, rồi gửi lịch đi duyệt.
 * Việc mới tạo ở trạng thái chưa có lịch; lịch chỉ thành thật sau khi duyệt.
 */
/**
 * Ghi kết quả đã duyệt vào CSDL.
 *
 * chuanMa: mã skill người dùng chọn cho lượt chat đó. Gắn vào từng việc, vì
 * việc KHÔNG có chuan_ma thì nút "giao cho AI" bị khoá (không có tiêu chí để
 * model làm theo), và Kaizen cũng bỏ qua kết quả của nó.
 *
 * phongNhan: phòng người dùng chọn ở ô chat, khi họ cố ý giao sang phòng
 * khác. Để null thì CSDL tự điền — tra qua bước chuẩn, không ra thì lấy
 * phòng người tạo (migration 0022). Gửi null chứ đừng gửi chuỗi rỗng: trigger
 * chỉ nhường chỗ khi cột đang null.
 *
 * Quyền giao sang phòng khác do RLS quyết, không do chỗ này. Giao diện chỉ ẩn
 * cái dropdown đi; ai gọi thẳng API với phòng khác vẫn bị Postgres chặn.
 */
export async function ganVaoLich(
  kq: KetQuaChay, toiId: string, chuanMa: string | null = null,
  phongNhan: string | null = null,
): Promise<string> {
  const s = db()
  const bao: string[] = []

  if (kq.baoNghi.length) {
    const dong = kq.baoNghi.flatMap((n) => {
      const ra: { ngay: Ngay; nguoi_id: string; ly_do: string | null }[] = []
      for (let d = n.tu_ngay; d <= n.den_ngay; ) {
        ra.push({ ngay: d, nguoi_id: toiId, ly_do: n.ly_do })
        const t = new Date(d + 'T00:00:00Z')
        t.setUTCDate(t.getUTCDate() + 1)
        d = t.toISOString().slice(0, 10)
      }
      return ra
    })
    const { error } = await s.from('ngay_nghi').upsert(dong, { onConflict: 'ngay,nguoi_id' })
    if (error) throw new Error(`Không ghi được ngày nghỉ: ${error.message}`)
    bao.push(`Đã ghi ${dong.length} ngày nghỉ.`)
  }

  // Tạo dự án TRƯỚC việc, vì việc cần id thật của dự án. Nếu bước này hỏng
  // thì dừng luôn, không tạo việc mồ côi không thuộc dự án nào — việc không
  // có du_an_id là việc không ai thấy trong màn dự án.
  const idTheoTen = new Map<string, string>()
  if (kq.duAnMoi.length) {
    const { data, error } = await s.from('du_an').insert(
      kq.duAnMoi.map((d) => ({ ma: d.ma, ten: d.ten, dang_chay: true })),
    ).select('id,ten,ma')
    if (error) throw new Error(`Không tạo được dự án: ${error.message}`)
    // RLS chặn thì PostgREST trả 201 với THÂN RỖNG, không có lỗi nào. Chỉ
    // quản trị mới tạo được dự án (chính sách du_an_tao), nên phải soát độ
    // dài, kẻo báo "đã tạo" mà chẳng tạo gì.
    const ra = (data ?? []) as { id: string; ten: string; ma: string }[]
    if (ra.length !== kq.duAnMoi.length) {
      throw new Error('Không tạo được dự án. Chỉ tài khoản quản trị mới tạo '
        + 'được dự án mới — nhờ quản trị tạo ở màn Khách hàng, rồi nhắc lại câu này.')
    }
    // Tra bằng KHOÁ chuẩn hoá, không bằng tên nguyên văn. Người dùng viết
    // "Dự án A" chỗ này, "dự án a" chỗ kia — gộp thì ra một dự án, nhưng tra
    // theo nguyên văn thì việc thứ hai không tìm thấy id, rơi vào du_an_id
    // rỗng, và RLS chặn nguyên cả mẻ ghi việc.
    for (const d of ra) idTheoTen.set(khoaTen(d.ten), d.id)
    bao.push(`Đã tạo ${ra.length} dự án: ${ra.map((d) => `${d.ten} (${d.ma})`).join(', ')}.`)
  }

  if (kq.viecMoi.length) {
    // Đếm trước việc không gắn được dự án nào. Model không nêu tên dự án thì
    // du_an_id rỗng, và việc rỗng dự án KHÔNG hiện trong màn dự án — nói ra,
    // đừng để người dùng tự phát hiện sau một tuần.
    const moCoi = kq.viecMoi.filter((v) => !v.du_an_id && !v.du_an_ten_moi).length
    const { data, error } = await s.from('viec').insert(
      kq.viecMoi.map((v) => ({
        ten: v.ten,
        du_an_id: v.du_an_id
          ?? (v.du_an_ten_moi ? idTheoTen.get(khoaTen(v.du_an_ten_moi)) ?? null : null),
        nguoi_lam_id: v.nguoi_lam_id ?? toiId,
        nguoi_tao_id: toiId,
        dinh_muc_id: v.dinh_muc_id ?? null,
        gio_uoc: v.gio_uoc,
        han: v.han,
        uu_tien: v.uu_tien,
        chuan_ma: chuanMa,
        phong_ban_ma: phongNhan,
        tu_agent: true,
      })),
    ).select()
    if (error) {
      // Câu RLS nguyên văn ("new row violates row-level security policy")
      // không nói được ai phải làm gì. Dịch ra thành việc cụ thể.
      const rls = /row-level security/i.test(error.message)
      throw new Error(rls
        ? 'Không tạo được việc: cơ sở dữ liệu từ chối ghi.'
          + (moCoi
            ? ` ${moCoi} việc chưa gắn dự án nào.`
              + ' Nói rõ tên dự án trong câu rồi gửi lại, hoặc nhờ quản trị chạy'
              + ' migration 0014 (npx supabase db push) để cho phép việc không thuộc dự án.'
            : ' Tài khoản này không có quyền ghi vào dự án đó.'
              + ' Nhờ quản trị thêm bạn vào dự án ở màn Khách hàng.')
        : `Không tạo được việc: ${error.message}`)
    }
    bao.push(`Đã tạo ${(data ?? []).length} việc.`
      + (moCoi ? ` ${moCoi} việc chưa gắn dự án nên không hiện trong màn dự án.` : ''))
  }

  if (kq.xepLai) {
    const moi = await lapLich({})
    const { data: hienTai } = await s.from('viec').select('*')
    const dx = await taoDeXuatTuLich(
      moi, toiId, kq.tomTat, (hienTai ?? []) as Viec[],
    )
    const so = (dx.viec_de_xuat ?? []).length
    bao.push(
      so
        ? `Đã gửi đề xuất ${so} việc đổi lịch, chờ quản lý duyệt.`
        : 'Lịch không đổi nên không gửi đề xuất nào.',
    )
  }

  return bao.join(' ')
}

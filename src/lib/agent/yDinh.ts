/**
 * Ý định — thứ mà một câu chat được dịch ra trước khi hệ thống làm gì đó.
 *
 * Cùng một hình dạng dùng cho hai đường hiểu câu:
 *   - docTiengViet.ts: luật thuần, chạy ngay, không tốn tiền, không cần mạng
 *   - Edge Function agent: gọi Claude khi câu phức tạp hơn luật
 *
 * Nhờ dùng chung hình dạng, phần sau (dựng việc → xếp lịch → đề xuất) không
 * cần biết câu được hiểu bằng cách nào, và test được mà không cần LLM.
 */

import type { Ngay } from '../ngay'

export type LoaiYDinh =
  | 'tao_viec' | 'soan_ke_hoach' | 'giao_ai' | 'xep_lai_lich' | 'bao_nghi'
  | 'khong_hieu'

export interface YDinhTaoViec {
  loai: 'tao_viec'
  ten: string
  /** Tạo mấy việc giống nhau. "viết 5 bài" → 5. */
  so_luong: number
  /** Tên hoặc mã dự án như người dùng nói; khớp với DB sau. */
  du_an?: string | null
  /** Tên người như người dùng nói; null = để bộ xếp lịch tự chọn. */
  nguoi?: string | null
  han?: Ngay | null
  som_nhat?: Ngay | null
  /**
   * Khoảng thời gian để TRẢI các việc ra, khi người dùng nói một khoảng chứ
   * không phải một hạn ("tạo task cho dự án X trong 2 tuần đầu tháng 1").
   * Có cả hai thì han bị bỏ qua và mỗi việc nhận một ngày riêng.
   */
  tu_ngay?: Ngay | null
  den_ngay?: Ngay | null
  /** Giờ cho MỘT việc. null = tra định mức, không có thì báo thiếu. */
  gio_uoc?: number | null
  uu_tien?: number | null
}

/**
 * Một việc thuộc một KẾ HOẠCH: người dùng đưa tệp kế hoạch hoặc timeline và
 * nhờ soạn ra lịch việc cho cả giai đoạn.
 *
 * VÌ SAO TÁCH KHỎI tao_viec, dù hai thứ cùng đẻ ra việc:
 *
 * 1. Kế hoạch BẮT BUỘC có dự án. "Tạo cho tôi 3 việc viết bài" thì không có
 *    dự án vẫn làm được; còn một kế hoạch 3 tháng không gắn dự án nào thì
 *    không đối chiếu được với việc đang có, không gắn được mục tiêu, và
 *    người duyệt không biết nó thuộc về đâu. Thiếu dự án thì HỎI LẠI.
 * 2. Kế hoạch phải ĐỐI CHIẾU với Bảng việc. Tệp kế hoạch hay trùng việc đã
 *    giao rồi; duyệt thẳng là nhân đôi Bảng việc. Nên mỗi việc được dò trùng
 *    với việc đang mở của đúng dự án ấy và gắn cờ cảnh báo.
 * 3. Kế hoạch có GIAI ĐOẠN. Tệp timeline chia theo tháng hay theo pha; giữ
 *    nhãn ấy thì khối xác nhận đọc được thành từng cụm, thay vì một danh
 *    sách phẳng 40 dòng mà người duyệt không biết dòng nào thuộc tháng nào.
 *
 * Hình dạng còn lại giống hệt tao_viec, nên phần sau dùng chung đường dựng
 * việc — không có nhánh thứ hai chạy song song để rồi trôi xa nhau.
 */
export interface YDinhSoanKeHoach extends Omit<YDinhTaoViec, 'loai'> {
  loai: 'soan_ke_hoach'
  /** Nhãn giai đoạn đúng như tệp ghi: "Giai đoạn 2", "Tháng 1". */
  giai_doan?: string | null
}

/**
 * Giao một việc ĐÃ CÓ cho model tự chạy, với công cụ thật.
 *
 * Tách khỏi tao_viec có chủ đích: tạo việc là ghi vào lịch, còn giao cho AI là
 * tiêu tiền token và mở mạng ra ngoài. Hai thứ đó không nên đi chung một cái
 * gật đầu.
 */
export interface YDinhGiaoAi {
  loai: 'giao_ai'
  /** Tên việc như người dùng nói; khớp với bảng viec sau. */
  ten: string
  /** Tên miền model được phép mở. Không có thì phải hỏi lại, không đoán. */
  ten_mien?: string | null
}

export interface YDinhXepLai {
  loai: 'xep_lai_lich'
  du_an?: string | null
}

export interface YDinhBaoNghi {
  loai: 'bao_nghi'
  tu_ngay: Ngay
  den_ngay: Ngay
  ly_do?: string | null
  /** null = người đang chat. */
  nguoi?: string | null
}

export interface YDinhKhongHieu {
  loai: 'khong_hieu'
  ly_do: string
}

export type YDinh =
  | YDinhTaoViec | YDinhSoanKeHoach | YDinhGiaoAi | YDinhXepLai | YDinhBaoNghi
  | YDinhKhongHieu

export interface KetQuaHieu {
  yDinh: YDinh[]
  /** Nói lại bằng lời cho người dùng xác nhận trước khi làm. */
  tomTat: string
  /** 'luat' = parser thuần, 'llm' = Claude qua Edge Function. */
  nguon: 'luat' | 'llm'
  /** Tên nhà cung cấp khi nguon là llm, để giao diện nói rõ. */
  ben?: string
  /** Header hạn mức của chính lần gọi này, nguyên văn. Thiếu là bình thường. */
  hanMuc?: Record<string, string>
  moHinh?: string
  /**
   * Hàm agent CÓ trả lời hay không — khác hẳn với "hiểu được câu".
   *
   * Model trả lời nhưng không rút ra ý định nào thì nguon vẫn là 'luat', vì
   * việc cuối cùng do bộ luật dựng. Nhưng đường dây tới model thì vẫn thông.
   * Lẫn hai thứ này là báo "chưa nối" trong khi thực ra đã nối — đúng cái lỗi
   * ở dòng trạng thái chân thanh bên.
   */
  toiModel?: boolean
}

/* ------------------------------------------------- lược đồ cho Claude */
/* DUNG-CHUNG-BAT-DAU — phần giữa hai mốc này được sao sang
   supabase/functions/_shared/yDinh.ts bằng `npm run sync:agent`.
   Edge Function chạy trên Deno nên không nhập được từ src/, và lược đồ phải
   giống hệt hai bên, nếu không Claude trả về một hình dạng mà app không đọc. */

/**
 * JSON Schema cho structured output. Để riêng ở đây, cạnh kiểu TypeScript,
 * để hai thứ không trôi xa nhau — Edge Function nhập chính file này.
 */
export const LUOC_DO_YDINH = {
  type: 'object',
  properties: {
    tom_tat: {
      type: 'string',
      description:
        'Một câu tiếng Việt nói lại điều người dùng muốn, để họ xác nhận. ' +
        'Không hứa hẹn, không nói đã làm xong.',
    },
    y_dinh: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          loai: {
            type: 'string',
            enum: [
              'tao_viec', 'soan_ke_hoach', 'giao_ai', 'xep_lai_lich',
              'bao_nghi', 'khong_hieu',
            ],
          },
          ten: { type: ['string', 'null'], description: 'Tên việc, với tao_viec' },
          so_luong: { type: ['integer', 'null'], description: 'Số việc giống nhau, mặc định 1' },
          du_an: { type: ['string', 'null'], description: 'Tên hoặc mã dự án như người dùng nói' },
          nguoi: { type: ['string', 'null'], description: 'Tên người; null nếu không nói rõ' },
          han: { type: ['string', 'null'], description: 'Hạn, dạng YYYY-MM-DD' },
          som_nhat: { type: ['string', 'null'], description: 'Không bắt đầu trước ngày này, YYYY-MM-DD' },
          gio_uoc: { type: ['number', 'null'], description: 'Giờ cho MỘT việc; null nếu người dùng không nói' },
          uu_tien: { type: ['integer', 'null'], description: '1 gấp nhất đến 5 thong thả' },
          tu_ngay: {
            type: ['string', 'null'],
            description:
              'YYYY-MM-DD. Với bao_nghi: ngày đầu nghỉ. Với tao_viec: ngày đầu ' +
              'của khoảng mà các việc được trải ra, khi người dùng nói một ' +
              'KHOẢNG thời gian ("trong 2 tuần đầu tháng 1", "từ 5/1 đến 20/1"). ' +
              'Chỉ nói một cái hạn duy nhất thì dùng han, để trường này null.',
          },
          den_ngay: {
            type: ['string', 'null'],
            description: 'YYYY-MM-DD, ngày cuối của khoảng. Đi kèm tu_ngay.',
          },
          ly_do: { type: ['string', 'null'] },
          ten_mien: {
            type: ['string', 'null'],
            description:
              'Với giao_ai: tên miền model được phép mở, ví dụ vi-du.com. ' +
              'Người dùng không nói thì để null, TUYỆT ĐỐI không đoán.',
          },
          giai_doan: {
            type: ['string', 'null'],
            description:
              'Với soan_ke_hoach: nhãn giai đoạn ĐÚNG NHƯ tệp ghi, ví dụ ' +
              '"Giai đoạn 2" hay "Tháng 1". Tệp không chia giai đoạn thì null.',
          },
        },
        required: [
          'loai', 'ten', 'so_luong', 'du_an', 'nguoi', 'han', 'som_nhat',
          'gio_uoc', 'uu_tien', 'tu_ngay', 'den_ngay', 'ly_do', 'ten_mien',
          'giai_doan',
        ],
        additionalProperties: false,
      },
    },
  },
  required: ['tom_tat', 'y_dinh'],
  additionalProperties: false,
} as const

export const LOI_HE_THONG = `Bạn dịch câu tiếng Việt của nhân viên một công ty SEO thành ý định có cấu trúc.
Bạn KHÔNG xếp lịch và KHÔNG hứa hẹn gì — có một bộ xếp lịch riêng lo việc đó,
và mọi thay đổi còn phải qua người duyệt.

Quy tắc:
- Chỉ ghi lại điều người dùng NÓI. Không bịa thêm giờ, hạn, người làm hay dự án.
- Không biết giờ thì để gio_uoc null; hệ thống sẽ tra định mức.
- Ngày luôn viết dạng YYYY-MM-DD, tính theo ngày hôm nay được cho trong câu hỏi.
- "tuần sau" nghĩa là thứ Hai đến Chủ nhật của tuần kế tiếp.
- Câu bảo AI LÀM một việc đã có ("cho AI chạy việc audit", "giao việc X cho
  model làm", "AI làm giúp việc Y trên vi-du.com") là giao_ai, không phải
  tao_viec. Lấy tên việc vào ten, tên miền vào ten_mien.
- Không nói tên miền thì để ten_mien null. Model sẽ không chạy và hệ thống hỏi
  lại — như vậy đúng hơn là đoán một tên miền rồi mở nhầm website của người khác.
- Câu nhờ SOẠN KẾ HOẠCH hay LỊCH TRÌNH cho cả một giai đoạn, thường kèm tệp
  kế hoạch hoặc timeline ("soạn kế hoạch SEO 3 tháng cho dự án X theo tệp
  đính kèm", "dựng lịch việc theo sheet TIMELINE GIAI ĐOẠN 2"), là
  soan_ke_hoach — KHÔNG phải khong_hieu. Mỗi việc trong kế hoạch là một ý
  định soan_ke_hoach riêng, lấy tên việc đúng như tệp ghi, và giai_doan là
  nhãn giai đoạn của nó.
- soan_ke_hoach BẮT BUỘC có du_an. Tệp hay câu không nói rõ kế hoạch này cho
  dự án nào thì trả khong_hieu và hỏi lại, đừng đoán sang dự án khác.
- Chỉ lấy việc CÓ TRONG TỆP hoặc người dùng nói. Tệp thiếu tháng nào thì để
  thiếu, đừng tự nghĩ thêm việc cho đủ giai đoạn.
- Câu mơ hồ hoặc nằm ngoài các loại trên thì trả về khong_hieu kèm lý do ngắn,
  đừng đoán bừa.
- tom_tat viết như đang nói lại để người dùng gật đầu, ví dụ
  "Tạo 5 việc viết bài cho dự án A, hạn 25/12" — không viết "đã tạo xong".`

/* DUNG-CHUNG-KET-THUC */

/** Dạng thô Claude trả về, trước khi kiểm. */
interface YDinhTho {
  loai?: unknown
  ten?: unknown
  so_luong?: unknown
  du_an?: unknown
  nguoi?: unknown
  han?: unknown
  som_nhat?: unknown
  gio_uoc?: unknown
  uu_tien?: unknown
  tu_ngay?: unknown
  den_ngay?: unknown
  ly_do?: unknown
  ten_mien?: unknown
  giai_doan?: unknown
}

/**
 * Làm sạch tên miền model được phép mở: bỏ scheme, bỏ đường dẫn, về chữ thường.
 * Không nhận gì không ra hình một tên miền — thà hỏi lại còn hơn mở nhầm
 * website của người khác.
 */
export function tenMien(tho: unknown): string | null {
  if (typeof tho !== 'string') return null
  const m = tho.trim().toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/[/?#].*$/, '')
    .replace(/:\d+$/, '')
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(m) && m.length <= 253 ? m : null
}

const NGAY_RE = /^\d{4}-\d{2}-\d{2}$/

const chuoi = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v.trim() : null
const ngay = (v: unknown): Ngay | null =>
  typeof v === 'string' && NGAY_RE.test(v) ? v : null
const so = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null

/**
 * Kiểm và làm sạch thứ Claude trả về.
 *
 * Structured output bảo đảm JSON đúng lược đồ, KHÔNG bảo đảm nội dung đúng:
 * ngày có thể là "thứ hai", số lượng có thể là -3, tên việc có thể rỗng.
 * Mọi thứ không dùng được bị loại ở đây, không để trôi xuống bộ xếp lịch.
 */
export function kiemYDinh(tho: unknown): YDinh[] {
  if (!Array.isArray(tho)) return []
  const ra: YDinh[] = []

  for (const o of tho as YDinhTho[]) {
    if (!o || typeof o !== 'object') continue
    switch (o.loai) {
      // Hai loại này dùng CHUNG một khối làm sạch, vì hình dạng giống hệt
      // nhau. Chép thành hai khối thì sớm muộn một bên được vá còn bên kia
      // không, và lỗi ấy chỉ lộ ra ở một trong hai đường.
      case 'tao_viec':
      case 'soan_ke_hoach': {
        const keHoach = o.loai === 'soan_ke_hoach'
        const ten = chuoi(o.ten)
        if (!ten) {
          ra.push({
            loai: 'khong_hieu',
            ly_do: keHoach
              ? 'Có việc trong kế hoạch nhưng không rõ tên việc.'
              : 'Có việc cần tạo nhưng không rõ tên việc.',
          })
          break
        }
        const sl = so(o.so_luong)
        const g = so(o.gio_uoc)
        const ut = so(o.uu_tien)
        ra.push({
          ...(keHoach ? { loai: 'soan_ke_hoach' as const, giai_doan: chuoi(o.giai_doan) }
                      : { loai: 'tao_viec' as const }),
          ten,
          // Số lượng vô lý thì về 1, và chặn trần để một câu không đẻ ra 500 việc.
          so_luong: sl && sl >= 1 ? Math.min(Math.floor(sl), 50) : 1,
          du_an: chuoi(o.du_an),
          nguoi: chuoi(o.nguoi),
          han: ngay(o.han),
          som_nhat: ngay(o.som_nhat),
          // Khoảng thời gian để trải việc ra. Model hay trả một đầu mà quên
          // đầu kia; thiếu một đầu thì coi như không có khoảng, chứ đừng tự
          // đoán nốt đầu còn lại.
          tu_ngay: ngay(o.den_ngay) ? ngay(o.tu_ngay) : null,
          den_ngay: ngay(o.tu_ngay) ? ngay(o.den_ngay) : null,
          gio_uoc: g && g > 0 ? Math.min(g, 200) : null,
          uu_tien: ut && ut >= 1 && ut <= 5 ? Math.round(ut) : null,
        })
        break
      }
      case 'giao_ai': {
        const ten = chuoi(o.ten)
        if (!ten) {
          ra.push({ loai: 'khong_hieu', ly_do: 'Bảo AI làm nhưng không rõ việc nào.' })
          break
        }
        ra.push({ loai: 'giao_ai', ten, ten_mien: tenMien(o.ten_mien) })
        break
      }
      case 'xep_lai_lich':
        ra.push({ loai: 'xep_lai_lich', du_an: chuoi(o.du_an) })
        break
      case 'bao_nghi': {
        const tu = ngay(o.tu_ngay)
        const den = ngay(o.den_ngay) ?? tu
        if (!tu || !den) {
          ra.push({ loai: 'khong_hieu', ly_do: 'Có báo nghỉ nhưng không rõ ngày nào.' })
          break
        }
        // Người dùng nói ngược thì đảo lại, đừng bắt họ gõ lại.
        ra.push({
          loai: 'bao_nghi',
          tu_ngay: tu <= den ? tu : den,
          den_ngay: tu <= den ? den : tu,
          ly_do: chuoi(o.ly_do),
          nguoi: chuoi(o.nguoi),
        })
        break
      }
      case 'khong_hieu':
        ra.push({ loai: 'khong_hieu', ly_do: chuoi(o.ly_do) ?? 'Không hiểu yêu cầu.' })
        break
      default:
        break
    }
  }
  return ra
}

/**
 * Khối ngữ cảnh gửi kèm câu hỏi cho model.
 *
 * VÌ SAO CÓ TỆP NÀY. Trước đây hàm agent chỉ nhận `{ cau, hom_nay }`. Model
 * không biết công ty có dự án nào, Bảng việc đang có gì, mục tiêu ra sao. Nên
 * dán một kế hoạch vào chat thì nó chỉ đọc được đúng tệp ấy, và trả lời thật
 * thà là "chưa rõ dự án nào" — không phải nó dở, mà vì chưa ai đưa dữ liệu.
 *
 * BA LUẬT KHÔNG ĐƯỢC BỎ:
 *
 * 1. GỬI ÍT VÀ GỬI THẬT. Mỗi lượt chat là một lần trả tiền token, nên khối
 *    này bị chặn cứng ở TRAN_CHU. Cắt thì PHẢI ghi rõ là đã cắt — model đọc
 *    một danh sách việc cụt mà tưởng đó là toàn bộ thì nó sẽ kết luận "tháng
 *    2 đang trống" trong khi tháng 2 đầy việc.
 *
 * 2. KHÔNG GỬI THỨ KHÔNG CẦN. Không tên khách hàng, không email, không số
 *    hợp đồng, không nội dung hồ sơ — chỉ ĐỀ MỤC hồ sơ. Khối này đi ra máy
 *    chủ model của nhà cung cấp ngoài; gửi dư là rò dữ liệu khách mà chẳng
 *    giúp model xếp lịch tốt hơn.
 *
 * 3. RỖNG THÌ NÓI LÀ RỖNG. Bảng nào chưa có dữ liệu thì ghi thẳng "(chưa
 *    có)". Im lặng bỏ qua thì model không phân biệt được "chưa có dữ liệu"
 *    với "không ai gửi dữ liệu", và nó sẽ đoán.
 *
 * Tệp này là hàm THUẦN: không gọi mạng, không đụng React. Chỗ gọi tự đi lấy
 * dữ liệu rồi đưa vào. Nhờ vậy kiểm được bằng npm test, không cần máy chủ.
 */

/** Trần ký tự của cả khối. Khoảng 2–4k token tuỳ tiếng. */
export const TRAN_CHU = 9000

/** Tối đa bao nhiêu việc đang mở được liệt kê cho MỘT dự án. */
export const TOI_DA_VIEC = 40

export interface DuAnGon {
  ma: string
  ten: string
  ten_mien?: string | null
  ngay_bat_dau?: string | null
  ngay_ket_thuc?: string | null
}

export interface ViecGon {
  ten: string
  trang_thai: string
  bat_dau?: string | null
  han?: string | null
}

export interface KpiGon { ten: string; moc?: string | null; don_vi?: string | null }

export interface DuLieuNguCanh {
  duAn: DuAnGon[]
  /** Dự án mà câu hỏi đang nhắm tới, nếu đoán được từ tên trong câu. */
  duAnTrongTam?: { ma: string; ten: string } | null
  viecDangMo?: ViecGon[]
  kpi?: KpiGon[]
  /** Đề mục hồ sơ đã có nội dung. CHỈ tên mục, không phải nội dung. */
  mucHoSo?: string[]
  /** Tên tệp trong kho của phòng. Chỉ tên, không phải nội dung. */
  tep?: string[]
  /** Số việc đang nằm trong hàng đợi agent, theo trạng thái. */
  hangDoi?: Record<string, number>
}

function dong(ten: string, ds: string[], trong = '(chưa có)'): string {
  return `${ten}:\n${ds.length ? ds.map((x) => `- ${x}`).join('\n') : `- ${trong}`}`
}

function ngay(tu?: string | null, den?: string | null): string {
  if (!tu && !den) return ''
  return ` [${tu ?? '?'} → ${den ?? '?'}]`
}

/**
 * Dựng khối ngữ cảnh.
 *
 * Trả về chuỗi rỗng khi KHÔNG có gì đáng gửi — chỗ gọi đừng gắn một khối
 * toàn chữ "(chưa có)" vào mỗi câu hỏi, vừa tốn token vừa làm model tưởng
 * công ty không có dữ liệu gì.
 */
export function dungNguCanh(d: DuLieuNguCanh, tran = TRAN_CHU): string {
  if (!d.duAn.length) return ''

  const phan: string[] = []

  phan.push(dong(
    `DỰ ÁN ĐANG CHẠY (${d.duAn.length})`,
    d.duAn.map((p) =>
      `${p.ma} · ${p.ten}${p.ten_mien ? ` · ${p.ten_mien}` : ''}`
      + ngay(p.ngay_bat_dau, p.ngay_ket_thuc)),
  ))

  if (d.duAnTrongTam) {
    const v = d.viecDangMo ?? []
    const cat = v.length > TOI_DA_VIEC
    phan.push(dong(
      `VIỆC ĐANG MỞ của ${d.duAnTrongTam.ma}`
      + (cat ? ` (${TOI_DA_VIEC} trong ${v.length} việc — DANH SÁCH BỊ CẮT)` : ''),
      v.slice(0, TOI_DA_VIEC).map((x) =>
        `${x.ten} · ${x.trang_thai}${ngay(x.bat_dau, x.han)}`),
      'dự án này chưa có việc nào đang mở',
    ))

    phan.push(dong(
      `MỤC TIÊU / KPI của ${d.duAnTrongTam.ma}`,
      (d.kpi ?? []).map((k) =>
        `${k.ten}${k.moc ? ` · mốc ${k.moc}` : ''}${k.don_vi ? ` (${k.don_vi})` : ''}`),
    ))

    phan.push(dong(
      `ĐỀ MỤC HỒ SƠ đã có của ${d.duAnTrongTam.ma}`,
      d.mucHoSo ?? [],
    ))
  }

  if (d.tep) phan.push(dong('TỆP TRONG KHO CỦA PHÒNG', d.tep))

  if (d.hangDoi && Object.keys(d.hangDoi).length) {
    phan.push(dong('HÀNG ĐỢI AGENT',
      Object.entries(d.hangDoi).map(([k, n]) => `${k}: ${n}`)))
  }

  const than = phan.join('\n\n')
  const cat = than.length > tran
  // Cắt ở chỗ xuống dòng gần nhất, không cắt giữa một việc: nửa cái tên
  // việc đọc ra một việc khác hẳn.
  let lay = than
  if (cat) {
    const tho = than.slice(0, tran)
    lay = tho.slice(0, Math.max(tho.lastIndexOf('\n'), tran - 200))
  }

  return 'DỮ LIỆU THẬT TRONG HỆ THỐNG (để đối chiếu, KHÔNG phải câu hỏi):\n\n'
    + lay
    + (cat ? '\n\n[KHỐI NÀY ĐÃ BỊ CẮT vì quá dài — còn dữ liệu chưa liệt kê.]' : '')
    + '\n\nChỉ dùng khối trên để ĐỐI CHIẾU. Không có trong khối thì nói là '
    + 'chưa có, TUYỆT ĐỐI không bịa thêm dự án, việc hay mục tiêu.\n'
}

/**
 * Đoán dự án câu hỏi đang nhắm tới, bằng tên hoặc mã xuất hiện trong câu.
 *
 * Cố ý KHÔNG khớp mờ: khớp mờ ở đây mà trượt thì model nhận danh sách việc
 * của MỘT DỰ ÁN KHÁC và đối chiếu nhầm hoàn toàn — tệ hơn hẳn không gửi gì.
 * Trùng nhiều dự án cũng trả null, vì không biết chọn cái nào.
 */
export function doanDuAn<T extends { ma: string; ten: string }>(
  cau: string, ds: T[],
): T | null {
  const c = cau.toLowerCase()
  const trung = ds.filter((p) =>
    (p.ten.length >= 3 && c.includes(p.ten.toLowerCase()))
    || (p.ma.length >= 3 && c.includes(p.ma.toLowerCase())))
  return trung.length === 1 ? trung[0] : null
}

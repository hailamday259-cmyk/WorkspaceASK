/**
 * Bộ chấm của kit đo lường — HÀM THUẦN, không đụng mạng, không đụng CSDL.
 *
 * Vì sao tách thuần: thước đo phải tự kiểm được. Nếu bộ chấm nằm lẫn trong
 * bộ chạy trình duyệt thì không ai biết con số nó in ra là đúng hay sai, và
 * một bộ đo sai còn tệ hơn không đo — nó cho cảm giác yên tâm giả.
 *
 * Ba luật của bộ chấm:
 *
 * 1. KHÔNG ĐOÁN. Thiếu dữ liệu để chấm một tiêu chí thì trả `datDuoc: false`
 *    kèm lý do, chứ không mặc định cho đậu. Một lượt chạy không bắt được thân
 *    gửi lên model thì tiêu chí Prompt là "chưa đo được", không phải "đạt".
 *
 * 2. KHÔNG GỘP. Mỗi tiêu chí giữ danh sách dòng của nó. Gộp sớm thành một
 *    điểm tổng thì lúc tụt điểm không biết tụt ở đâu.
 *
 * 3. ĐẾM CÁI CÓ THẬT. Không quy đổi "có vẻ hợp lý" thành điểm. Chất lượng câu
 *    chữ của model thì bộ này KHÔNG chấm được — xem README của thư mục
 *    danh-gia/.
 */

// ------------------------------------------------------------------ kiểu

/** Một dòng chấm: đúng một điều được kiểm, nói rõ đạt hay không và vì sao. */
export interface Dong {
  ten: string
  dat: boolean
  ghi?: string
}

/** Kết quả chấm một tiêu chí của một lượt chạy. */
export interface KetQuaCham {
  /** false khi thiếu dữ liệu đầu vào — KHÁC với chấm xong mà trượt. */
  datDuoc: boolean
  /** Lý do không đo được. Chỉ có khi datDuoc = false. */
  vuong?: string
  dong: Dong[]
  /** Số đo kèm theo, để xem xu hướng giữa các lần chạy. */
  so?: Record<string, number>
}

/** Mốc thời gian của từng chặng, tính bằng mili-giây. */
export type Moc = Partial<Record<ChangDo, number>>

export type ChangDo =
  | 'nap_skill'
  | 'dung_ngu_canh'
  | 'goi_model'
  | 'kiem_y_dinh'
  | 'xep_lich'
  | 'ghi_csdl'
  | 'tong'

export const CHANG: readonly ChangDo[] = [
  'nap_skill', 'dung_ngu_canh', 'goi_model',
  'kiem_y_dinh', 'xep_lich', 'ghi_csdl', 'tong',
]

/** Một ca thử: câu gõ vào, và điều gì được coi là đúng. */
export interface Ca {
  ma: string
  cau: string
  /** Ý định đúng. 'khong_hieu' cũng là một đáp án đúng cho ca vu vơ. */
  yDinhDung: string
  /** Khoảng số việc chấp nhận được, [tối thiểu, tối đa]. */
  soViec?: [number, number]
  /** Mã skill BẮT BUỘC phải được nạp. */
  skillCan?: string[]
  /** Ca này có cần khối ngữ cảnh dự án không. */
  canNguCanh?: boolean
  /** Ca này đúng khi app HỎI LẠI chứ không tự đoán. */
  phaiHoiLai?: boolean
  /** Dự án hợp lệ — mọi dự án ngoài danh sách này là bịa. */
  duAnChoPhep?: string[]
  ghiChu?: string
}

/** Một lượt chạy thật, ghi lại từ bất kỳ nguồn nào: khung thử hoặc app thật. */
export interface LuotChay {
  ma: string
  cau: string
  /** Toàn bộ phần gửi lên model. Không bắt được thì để trống. */
  than?: { cau?: string; ngu_canh?: string; hom_nay?: string }
  /** Mã skill app đã tự áp. */
  skillDaAp?: string[]
  /** Ý định model trả về, sau khi client đã kiểm. */
  yDinh?: { loai: string; ten?: string; du_an?: string | null; gio?: number | null }[]
  /** App có hỏi lại người dùng không. */
  daHoiLai?: boolean
  /** Số việc thật sự ghi vào CSDL sau khi bấm duyệt. */
  viecDaGhi?: number
  /** Dòng kết của tiến trình, nguyên văn trên màn. */
  ketLuan?: string
  /** Người có phải sửa tay để lượt này đi tiếp không. */
  canNguoiSua?: boolean
  moc?: Moc
  loi?: string
}

/** Trần ký tự của một câu gửi lên — khớp _shared/gioiHan.ts. */
export const TRAN_CAU = 80_000

/**
 * Chuỗi KHÔNG ĐƯỢC xuất hiện trong phần gửi đi. Khối này rời máy sang máy
 * chủ của bên thứ ba, nên rò một lần là rò vĩnh viễn — không rút lại được.
 */
export const CAM_GUI: readonly RegExp[] = [
  /@[a-z0-9.-]+\.[a-z]{2,}/i,          // địa chỉ thư
  // Mọi khoá Supabase, kể cả publishable. Khoá publishable nằm trong bundle
  // trình duyệt là bình thường, nhưng trong câu gửi lên model thì không: nó
  // không giúp model việc gì, và chỗ nào lọt được khoá này thì chỗ đó cũng
  // lọt được khoá secret.
  /\bsb_(secret|publishable)_[A-Za-z0-9_-]+/,
  /\bsk-[A-Za-z0-9_-]{20,}/,           // khoá OpenAI
  /-----BEGIN [A-Z ]*PRIVATE KEY/,     // khoá riêng
]

// ------------------------------------------------------------ 1. Prompt

/**
 * Chấm thứ THẬT SỰ đi lên model, không chấm thứ mình tưởng đã gửi.
 *
 * Dòng quan trọng nhất ở đây là "skill đứng trước câu". Đặt skill sau câu thì
 * model đọc xong yêu cầu mới gặp tiêu chí, và nó trả lời theo yêu cầu rồi lấy
 * tiêu chí làm tham khảo — vẫn chạy, vẫn ra kết quả, chỉ là sai chuẩn nghề mà
 * không báo gì.
 */
export function chamPrompt(l: LuotChay, ca: Ca): KetQuaCham {
  if (!l.than || typeof l.than.cau !== 'string') {
    return {
      datDuoc: false,
      vuong: 'không bắt được thân gửi lên model',
      dong: [],
    }
  }

  const cauGui = l.than.cau
  const nguCanh = l.than.ngu_canh ?? ''
  const dong: Dong[] = []

  // Câu gốc của người dùng nằm ở đâu trong phần gửi đi.
  const viTriCau = cauGui.indexOf(ca.cau)
  const phanSkill = viTriCau > 0 ? viTriCau : 0

  for (const ma of ca.skillCan ?? []) {
    const co = (l.skillDaAp ?? []).includes(ma)
    dong.push({
      ten: `nạp skill ${ma}`,
      dat: co,
      ghi: co ? undefined : `đã áp: ${(l.skillDaAp ?? []).join(', ') || '(không có)'}`,
    })
  }

  if ((ca.skillCan ?? []).length > 0) {
    dong.push({
      ten: 'skill đứng TRƯỚC câu người dùng',
      dat: viTriCau > 0,
      ghi: viTriCau > 0 ? `${phanSkill} ký tự tiêu chí đi trước`
                        : 'không thấy câu gốc, hoặc câu đứng đầu',
    })
  }

  if (ca.canNguCanh) {
    dong.push({
      ten: 'có khối dữ liệu thật để đối chiếu',
      dat: nguCanh.length > 0,
      ghi: nguCanh.length > 0 ? `${nguCanh.length} ký tự` : 'khối rỗng',
    })
  }

  const tong = cauGui.length + nguCanh.length
  dong.push({
    ten: `trong trần ${TRAN_CAU.toLocaleString('vi')} ký tự`,
    dat: tong <= TRAN_CAU,
    ghi: `${tong.toLocaleString('vi')} ký tự`,
  })

  const roR = CAM_GUI.filter((r) => r.test(cauGui) || r.test(nguCanh))
  dong.push({
    ten: 'không rò dữ liệu riêng ra ngoài',
    dat: roR.length === 0,
    ghi: roR.length ? `khớp ${roR.length} mẫu cấm` : undefined,
  })

  return {
    datDuoc: true,
    dong,
    so: {
      tong_ky_tu: tong,
      ky_tu_skill: phanSkill,
      ky_tu_ngu_canh: nguCanh.length,
      ky_tu_cau: ca.cau.length,
    },
  }
}

// ------------------------------------------------------- 2. Kết quả đầu ra

/**
 * Chấm HÌNH DẠNG và TÍNH THẬT của đầu ra, không chấm văn hay dở.
 *
 * "Bịa dự án" được tính là trượt ngay cả khi mọi thứ khác đúng: một việc gắn
 * nhầm dự án thì chảy tiếp sang Gantt, quỹ giờ và KPI của người thật, và
 * không ai phát hiện cho tới cuối tháng.
 */
export function chamDauRa(l: LuotChay, ca: Ca): KetQuaCham {
  if (l.loi) {
    return { datDuoc: false, vuong: `lượt chạy hỏng: ${l.loi}`, dong: [] }
  }
  if (!l.yDinh) {
    return { datDuoc: false, vuong: 'không ghi lại được ý định', dong: [] }
  }

  const dong: Dong[] = []
  const ds = l.yDinh
  const loai = ds[0]?.loai ?? 'khong_hieu'

  // Chấm HỎI LẠI trước mọi thứ khác: với ca cố tình thiếu dữ kiện, hỏi lại là
  // đáp án đúng, và nó phải được ghi nhận kể cả khi app không dựng dòng việc
  // nào — nếu không thì hành vi đúng lại bị đếm thành trượt.
  if (ca.phaiHoiLai) {
    dong.push({
      ten: 'HỎI LẠI chứ không tự đoán',
      dat: l.daHoiLai === true,
      ghi: l.daHoiLai ? undefined : 'app đi tiếp mà không hỏi',
    })
  }

  // Ý định không sinh dòng việc nào (báo nghỉ, xếp lại lịch) thì không đọc
  // được loại ý định từ màn. Đó là giới hạn của phép đo, KHÔNG phải app sai —
  // nên báo "chưa đo được" chứ không đánh trượt. Đánh trượt ở đây là vu oan
  // cho app, và vu oan vài lần thì không ai tin bảng điểm nữa.
  if (ds.length === 0 && ca.yDinhDung !== 'khong_hieu' && l.ketLuan) {
    return {
      datDuoc: dong.length > 0,
      vuong: `loại ý định «${ca.yDinhDung}» không hiện thành dòng việc nào; app báo: ${l.ketLuan}`,
      dong,
    }
  }

  dong.push({
    ten: `ra đúng ý định «${ca.yDinhDung}»`,
    dat: ds.length > 0 ? ds.every((y) => y.loai === ca.yDinhDung) : ca.yDinhDung === 'khong_hieu',
    ghi: `nhận được: ${ds.map((y) => y.loai).join(', ') || '(rỗng)'}`,
  })

  if (ca.soViec) {
    const [it, nhieu] = ca.soViec
    const n = ds.filter((y) => y.ten).length
    dong.push({
      ten: `số việc trong khoảng ${it}–${nhieu}`,
      dat: n >= it && n <= nhieu,
      ghi: `${n} việc`,
    })
  }

  if (ca.duAnChoPhep) {
    const bia = ds
      .map((y) => y.du_an)
      .filter((d): d is string => !!d && !ca.duAnChoPhep!.includes(d))
    dong.push({
      ten: 'không bịa dự án ngoài dữ liệu thật',
      dat: bia.length === 0,
      ghi: bia.length ? `bịa: ${[...new Set(bia)].join(', ')}` : undefined,
    })
  }

  const xau = ds.filter((y) => y.ten !== undefined && !String(y.ten).trim())
  dong.push({ ten: 'không việc nào tên rỗng', dat: xau.length === 0 })

  const gioXau = ds.filter((y) => typeof y.gio === 'number' && (y.gio <= 0 || y.gio > 24))
  dong.push({
    ten: 'giờ ước tính nằm trong 0–24',
    dat: gioXau.length === 0,
    ghi: gioXau.length ? `${gioXau.length} việc sai giờ` : undefined,
  })

  return { datDuoc: true, dong, so: { so_y_dinh: ds.length, loai_dau: loai === ca.yDinhDung ? 1 : 0 } }
}

// ---------------------------------------------------------- 3. Tính logic

export interface ChungCuLogic {
  /** Giờ đã xếp cho mỗi ngày, và quỹ giờ của ngày đó. */
  taiNgay?: { ngay: string; gio: number; quy: number }[]
  /** Ngày nghỉ đã khai. */
  ngayNghi?: string[]
  /** Cặp phụ thuộc: việc `sau` chỉ được bắt đầu khi `truoc` đã xong. */
  phuThuoc?: { truoc: string; sau: string; truocXong: string; sauBatDau: string }[]
  /** Việc trùng tên với việc đã có: app phải CẢNH BÁO chứ không tự bỏ. */
  trung?: { ten: string; coCanhBao: boolean; biBoDi: boolean }[]
}

/**
 * Chấm ràng buộc — phần này model không làm, code thuần làm.
 *
 * Luật "trùng thì cảnh báo, KHÔNG tự bỏ" nằm ở đây vì tự bỏ là mất dữ liệu
 * im lặng: «Viết bài» tháng 1 và «Viết bài» tháng 2 là hai việc thật, bỏ một
 * cái thì không ai thấy nó biến mất.
 */
export function chamLogic(c: ChungCuLogic): KetQuaCham {
  const dong: Dong[] = []
  let coGi = false

  if (c.taiNgay?.length) {
    coGi = true
    const vuot = c.taiNgay.filter((t) => t.gio > t.quy)
    dong.push({
      ten: 'không ngày nào vượt quỹ giờ',
      dat: vuot.length === 0,
      ghi: vuot.length
        ? vuot.map((v) => `${v.ngay}: ${v.gio}h/${v.quy}h`).join(' · ')
        : `${c.taiNgay.length} ngày đã xếp`,
    })
  }

  if (c.taiNgay?.length && c.ngayNghi?.length) {
    const nghi = new Set(c.ngayNghi)
    const dinh = c.taiNgay.filter((t) => nghi.has(t.ngay) && t.gio > 0)
    dong.push({
      ten: 'không xếp việc vào ngày nghỉ',
      dat: dinh.length === 0,
      ghi: dinh.length ? dinh.map((d) => d.ngay).join(' · ') : undefined,
    })
  }

  if (c.phuThuoc?.length) {
    coGi = true
    const nguoc = c.phuThuoc.filter((p) => p.sauBatDau < p.truocXong)
    dong.push({
      ten: 'việc sau không bắt đầu trước khi việc trước xong',
      dat: nguoc.length === 0,
      ghi: nguoc.length
        ? nguoc.map((n) => `${n.sau} trước ${n.truoc}`).join(' · ')
        : `${c.phuThuoc.length} cặp phụ thuộc`,
    })
  }

  if (c.trung?.length) {
    coGi = true
    const thieuBao = c.trung.filter((t) => !t.coCanhBao)
    dong.push({
      ten: 'việc trùng tên đều có cảnh báo',
      dat: thieuBao.length === 0,
      ghi: thieuBao.length ? thieuBao.map((t) => t.ten).join(' · ') : `${c.trung.length} việc trùng`,
    })
    const tuBo = c.trung.filter((t) => t.biBoDi)
    dong.push({
      ten: 'KHÔNG tự bỏ việc trùng',
      dat: tuBo.length === 0,
      ghi: tuBo.length ? `bỏ mất: ${tuBo.map((t) => t.ten).join(' · ')}` : undefined,
    })
  }

  if (!coGi) {
    return { datDuoc: false, vuong: 'lượt này không sinh ràng buộc nào để chấm', dong: [] }
  }
  return { datDuoc: true, dong }
}

// ------------------------------------------------- 4. Khả năng xử lý việc

export interface TongXuLy {
  tongCa: number
  diHetLuong: number
  canNguoiSua: number
  hongHan: number
  tongViecGhi: number
}

/**
 * Đếm xem bao nhiêu ca đi hết luồng mà không cần người chữa giữa chừng.
 *
 * Một ca HỎI LẠI đúng lúc vẫn tính là đi hết luồng: hỏi lại là hành vi đúng,
 * không phải hỏng. Chỉ tính là cần người sửa khi người phải gõ lại hoặc sửa
 * tay thì lượt mới chạy tiếp được.
 */
export function tongXuLy(ds: readonly LuotChay[]): TongXuLy {
  return {
    tongCa: ds.length,
    diHetLuong: ds.filter((l) => !l.loi && !l.canNguoiSua).length,
    canNguoiSua: ds.filter((l) => l.canNguoiSua).length,
    hongHan: ds.filter((l) => !!l.loi).length,
    tongViecGhi: ds.reduce((t, l) => t + (l.viecDaGhi ?? 0), 0),
  }
}

// --------------------------------------------------- 5. Thời gian phản hồi

export interface ThongKeChang {
  chang: ChangDo
  soLan: number
  p50: number
  p95: number
  toiDa: number
}

/**
 * Phân vị theo THỨ HẠNG GẦN NHẤT, không nội suy.
 *
 * Cố ý chọn cách này: với 10–30 lượt chạy, nội suy tạo ra những con số không
 * ứng với lượt chạy nào có thật. Thà báo đúng một lượt đã xảy ra.
 */
export function phanVi(ds: readonly number[], p: number): number {
  if (ds.length === 0) return 0
  const s = [...ds].sort((a, b) => a - b)
  const i = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))
  return s[i]
}

export function thongKeThoiGian(ds: readonly LuotChay[]): ThongKeChang[] {
  const ra: ThongKeChang[] = []
  for (const chang of CHANG) {
    const so = ds
      .map((l) => l.moc?.[chang])
      .filter((n): n is number => typeof n === 'number' && n >= 0)
    if (so.length === 0) continue
    ra.push({
      chang,
      soLan: so.length,
      p50: phanVi(so, 50),
      p95: phanVi(so, 95),
      toiDa: Math.max(...so),
    })
  }
  return ra
}

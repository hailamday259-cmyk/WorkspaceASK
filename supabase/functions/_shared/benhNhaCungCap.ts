/**
 * Xếp loại lỗi của nhà cung cấp model thành một câu an toàn để trả ra client.
 *
 * Hai thái cực đều sai. Ném nguyên văn lỗi ra ngoài thì lộ cấu hình, có khi lộ
 * cả một phần khoá. Nhưng trả đúng một câu "Thử lại sau" cho MỌI lỗi thì người
 * dùng ngồi thử mãi — khoá sai thì thử đến sang năm cũng vẫn sai, mà không ai
 * nói cho họ biết.
 *
 * Nên: nói ĐÚNG LOẠI bệnh và việc cần làm.
 *
 * VÀ: nhánh cuối PHẢI mang theo lý do thật, đã bôi kín khoá.
 *
 * Bản cũ nuốt sạch: mọi lỗi lạ đều ra đúng một câu "Thử lại sau". Khi Gemini
 * trả 400 vì một chi tiết trong yêu cầu, người dùng đọc được "thử lại sau",
 * ngồi thử mãi, và KHÔNG AI — kể cả người viết mã — đoán được chuyện gì. Lỗi
 * ấy đã xảy ra thật và mất mấy lượt mới tìm ra. Giấu lý do không làm hệ
 * thống an toàn hơn, chỉ làm nó không sửa được.
 *
 * Thứ thật sự nguy hiểm là khoá API, nên bôi kín riêng khoá, rồi cắt ngắn.
 */

export interface Benh { cau: string; ma: number }

/**
 * Bôi kín mọi thứ trông giống khoá trước khi cho một chữ nào ra ngoài.
 *
 * Thà bôi nhầm một chuỗi vô hại còn hơn để lọt nửa cái khoá.
 */
export function boiKinKhoa(m: string): string {
  return m
    .replace(/AIza[0-9A-Za-z_\-]{10,}/g, '«khoá đã ẩn»')
    .replace(/sk-[A-Za-z0-9_\-]{10,}/g, '«khoá đã ẩn»')
    .replace(/sb_(secret|publishable)_[A-Za-z0-9_\-]{6,}/g, '«khoá đã ẩn»')
    .replace(/\b[Bb]earer\s+[A-Za-z0-9._\-]{12,}/g, 'Bearer «khoá đã ẩn»')
    .replace(/ey[A-Za-z0-9_\-]{18,}\.[A-Za-z0-9_\-]{10,}/g, '«khoá đã ẩn»')
}

/** Rút gọn lý do của nhà cung cấp thành một mẩu đọc được, đã bôi kín khoá. */
export function lyDoGon(m: string): string {
  const sach = boiKinKhoa(m).replace(/\s+/g, ' ').trim()
  // Thân lỗi của Google là JSON nhiều tầng; hai trường này mới đáng đọc.
  const td = sach.match(/"message"\s*:\s*"((?:[^"\\]|\\.){4,300})"/)
  const tt = sach.match(/"status"\s*:\s*"([A-Z_]{3,40})"/)
  const loi = td ? td[1].replace(/\\"/g, '"') : sach
  const dau = tt && !loi.includes(tt[1]) ? `${tt[1]}: ` : ''
  const ra = dau + loi
  return ra.length > 240 ? ra.slice(0, 240) + '…' : ra
}

export function xepLoaiBenh(m: string, ben: string): Benh {
  const c = m.toLowerCase()
  const ten = ben === 'openai' ? 'OpenAI' : ben === 'claude' ? 'Claude'
    : ben === 'gemini' ? 'Gemini' : 'dịch vụ chat'
  const bienMoHinh = ben === 'gemini' ? 'GEMINI_MODEL'
    : ben === 'claude' ? 'ANTHROPIC_MODEL' : 'OPENAI_MODEL'

  // Gemini báo khoá sai bằng 400 API_KEY_INVALID, KHÔNG phải 401. Không bắt
  // riêng thì nó rơi xuống nhánh cuối và người dùng đọc được "Thử lại sau" —
  // thử đến sang năm vẫn sai. Đặt trước mọi nhánh khác vì 400 quá chung.
  if (/api_key_invalid|api key not valid|invalid authentication credentials/.test(c))
    return {
      cau: `Gemini từ chối khoá API — khoá sai hoặc đã bị thu hồi. ` +
        `Lấy khoá mới ở Google AI Studio, đặt lại GEMINI_API_KEY rồi deploy lại hàm agent.`,
      ma: 401,
    }
  // Khoá đúng nhưng dự án Google Cloud chưa bật API. Lỗi này hay gặp với
  // khoá tạo từ Cloud Console, và câu báo mặc định chẳng gợi ý được gì.
  if (/service_disabled|has not been used in project|generativelanguage\.googleapis\.com.*disabled/.test(c))
    return {
      cau: `Khoá Gemini đúng nhưng dự án Google chưa bật Generative Language API. ` +
        `Bật API đó trong Google Cloud Console rồi thử lại sau vài phút.`,
      ma: 403,
    }

  if (/\b401\b|unauthor|incorrect api key|invalid api key|invalid_api_key/.test(c))
    return {
      cau: `${ten} từ chối khoá API — khoá sai, đã bị thu hồi, hoặc đặt nhầm biến. ` +
        `Đặt lại rồi deploy lại hàm agent.`,
      ma: 401,
    }
  if (/\b403\b|forbidden|permission|does not have access/.test(c))
    return {
      cau: `${ten} nhận ra khoá nhưng không cho dùng model này. ` +
        `Kiểm quyền của khoá, hoặc đổi ${bienMoHinh} sang model tài khoản được dùng.`,
      ma: 403,
    }
  if (/\b429\b|rate limit|quota|insufficient_quota|billing|resource_exhausted/.test(c))
    return {
      cau: `${ten} báo hết hạn mức hoặc tài khoản chưa nạp tiền. ` +
        `Vào trang tài khoản kiểm số dư rồi thử lại.`,
      ma: 429,
    }
  if (/\b404\b|model_not_found|does not exist|is not found for api version/.test(c))
    return {
      cau: `${ten} không có model đang đặt. Đổi ${bienMoHinh} sang tên model có thật.`,
      ma: 404,
    }
  if (/\b5\d\d\b|timeout|timed out|aborted|econn|network/.test(c))
    return { cau: `${ten} đang lỗi hoặc quá chậm. Thử lại sau vài phút.`, ma: 502 }

  // 400 là lỗi VĨNH VIỄN — yêu cầu sai chỗ nào đó. Bảo "thử lại sau" là nói
  // sai: thử bao nhiêu lần cũng vẫn hỏng. Phải nêu lý do nhà cung cấp đưa,
  // vì chỉ có nó mới chỉ được chỗ sai.
  if (/\b400\b|invalid_argument|bad request/.test(c))
    return {
      cau: `${ten} từ chối yêu cầu (lỗi cố định, thử lại không hết). `
        + `Lý do ${ten} đưa ra: ${lyDoGon(m)}`,
      ma: 400,
    }

  // Nhánh cuối: không biết bệnh gì thì PHẢI đưa lý do thật ra, đã bôi kín
  // khoá. Một câu "Thử lại sau" trống rỗng là ngõ cụt cho cả người dùng lẫn
  // người sửa mã.
  return { cau: `Không gọi được ${ten}. Lý do: ${lyDoGon(m)}`, ma: 502 }
}

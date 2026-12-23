/**
 * Xếp loại lỗi của nhà cung cấp model thành một câu an toàn để trả ra client.
 *
 * Hai thái cực đều sai. Ném nguyên văn lỗi ra ngoài thì lộ cấu hình, có khi lộ
 * cả một phần khoá. Nhưng trả đúng một câu "Thử lại sau" cho MỌI lỗi thì người
 * dùng ngồi thử mãi — khoá sai thì thử đến sang năm cũng vẫn sai, mà không ai
 * nói cho họ biết.
 *
 * Nên: nói ĐÚNG LOẠI bệnh và việc cần làm, không kèm chữ nào của nhà cung cấp.
 */

export interface Benh { cau: string; ma: number }

export function xepLoaiBenh(m: string, ben: string): Benh {
  const c = m.toLowerCase()
  const ten = ben === 'openai' ? 'OpenAI' : ben === 'claude' ? 'Claude' : 'dịch vụ chat'

  if (/\b401\b|unauthor|incorrect api key|invalid api key|invalid_api_key/.test(c))
    return {
      cau: `${ten} từ chối khoá API — khoá sai, đã bị thu hồi, hoặc đặt nhầm biến. ` +
        `Đặt lại rồi deploy lại hàm agent.`,
      ma: 401,
    }
  if (/\b403\b|forbidden|permission|does not have access/.test(c))
    return {
      cau: `${ten} nhận ra khoá nhưng không cho dùng model này. ` +
        `Kiểm quyền của khoá, hoặc đổi OPENAI_MODEL sang model tài khoản được dùng.`,
      ma: 403,
    }
  if (/\b429\b|rate limit|quota|insufficient_quota|billing/.test(c))
    return {
      cau: `${ten} báo hết hạn mức hoặc tài khoản chưa nạp tiền. ` +
        `Vào trang tài khoản kiểm số dư rồi thử lại.`,
      ma: 429,
    }
  if (/\b404\b|model_not_found|does not exist/.test(c))
    return {
      cau: `${ten} không có model đang đặt. Đổi OPENAI_MODEL sang tên model có thật.`,
      ma: 404,
    }
  if (/\b5\d\d\b|timeout|timed out|aborted|econn|network/.test(c))
    return { cau: `${ten} đang lỗi hoặc quá chậm. Thử lại sau vài phút.`, ma: 502 }

  return { cau: `Không gọi được ${ten}. Thử lại sau.`, ma: 502 }
}

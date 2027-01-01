/**
 * Dò việc trùng giữa kế hoạch mới soạn và Bảng việc đang có.
 *
 * VÌ SAO CẦN. Tệp kế hoạch khách gửi thường chồng lên việc đã giao từ tháng
 * trước. Duyệt thẳng là Bảng việc nhân đôi: hai dòng "Audit technical" cùng
 * một dự án, hai người cùng làm, và không ai biết dòng nào mới.
 *
 * HAI LUẬT:
 *
 * 1. CẢNH BÁO, KHÔNG TỰ BỎ. Trùng tên không chắc là trùng việc — "Viết bài"
 *    tháng 1 và "Viết bài" tháng 2 là hai việc thật. Nên hàm này chỉ gắn cờ;
 *    bỏ hay giữ là quyết định của người duyệt, hiện rõ trong khối xác nhận.
 *
 * 2. KHÔNG KHỚP MỜ. Chỉ coi là trùng khi tên RÚT GỌN bằng nhau (bỏ dấu, bỏ
 *    hoa thường, bỏ khoảng trắng thừa, bỏ đuôi đánh số "(2/5)" mà app tự
 *    thêm). Khớp mờ ở đây mà trượt thì người duyệt thấy cảnh báo sai, vài
 *    lần là họ bỏ qua mọi cảnh báo — lúc ấy cái cờ này thành vô dụng.
 *
 * Hàm thuần, không đụng mạng: chỗ gọi tự đọc Bảng việc rồi đưa tên vào.
 */

/** Rút gọn tên việc về dạng so sánh được. */
export function rutGon(ten: string): string {
  return ten
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase()
    // Đuôi "(2/5)" là do app thêm khi tạo nhiều việc giống nhau, không phải
    // người dùng gõ. Giữ lại thì việc thứ hai không bao giờ bị coi là trùng.
    .replace(/\s*\(\d+\s*\/\s*\d+\)\s*$/, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export interface ViecDaCo {
  ten: string
  trang_thai?: string | null
  han?: string | null
}

export interface CoTrung {
  /** Tên việc đang có mà việc mới trùng với nó. */
  ten: string
  trang_thai: string | null
  han: string | null
}

/**
 * Tìm việc đang có trùng tên với `tenMoi`.
 *
 * Trả null khi không trùng. Trùng nhiều thì trả cái đầu tiên: người duyệt
 * chỉ cần biết "việc này đã có rồi", không cần danh sách.
 */
export function timTrung(tenMoi: string, daCo: ViecDaCo[]): CoTrung | null {
  const g = rutGon(tenMoi)
  if (!g) return null
  const v = daCo.find((x) => rutGon(x.ten) === g)
  return v ? { ten: v.ten, trang_thai: v.trang_thai ?? null, han: v.han ?? null } : null
}

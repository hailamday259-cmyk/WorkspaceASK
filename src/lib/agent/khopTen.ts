/**
 * Khớp tên việc người dùng gõ trong chat với tên việc trong CSDL.
 *
 * Tách riêng khỏi chay.ts vì chay.ts nhập supabase.ts, mà file đó đọc
 * import.meta.env ngay khi nạp — kiểm thử phần thuần này sẽ phải dựng cả Vite.
 *
 * Khớp tên là chỗ dễ gây hại nếu làm ẩu: khớp nhầm nghĩa là model chạy trên
 * một dự án khác. Nên quy tắc ở đây cố ý chặt: trùng hẳn thì thắng tuyệt đối,
 * và mơ hồ thì trả về nhiều kết quả để bên gọi hỏi lại, không tự chọn.
 */

/** Bỏ dấu và chuẩn hoá, để "audit technical" khớp được "Audit Technical". */
export function khongDau(x: string): string {
  return x
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // [đĐ]: NFD không tách Đ hoa, nên chỉ thay [đ] sẽ bỏ sót mọi tên mở
    // đầu bằng Đ (Đông, Đà Nẵng, Đặt guest post).
    .replace(/[đĐ]/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Lọc việc theo tên. Khớp đúng hẳn thì ưu tiên tuyệt đối; không có thì mới xét
 * khớp một phần. Trả về nhiều phần tử nghĩa là mơ hồ, bên gọi phải hỏi lại.
 */
export function locTheoTen<T extends { ten: string }>(ds: T[], ten: string): T[] {
  const c = khongDau(ten)
  if (!c) return []
  const dung = ds.filter((v) => khongDau(v.ten) === c)
  if (dung.length) return dung
  return ds.filter((v) => khongDau(v.ten).includes(c))
}

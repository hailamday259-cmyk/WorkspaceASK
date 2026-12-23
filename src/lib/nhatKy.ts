/**
 * Đổi dòng nhật ký trong CSDL thành câu người đọc hiểu.
 *
 * Bảng nhat_ky do trigger ghi, nên nó nói bằng tiếng của CSDL: bang =
 * 'viec', hanh_dong = 'INSERT'. Đưa thẳng lên màn hình thì không ai đọc nổi.
 *
 * Bảng hay hành động LẠ thì vẫn hiện nguyên văn, đừng giấu. Giấu một dòng
 * không dịch được là làm nhật ký nói dối: người đọc tưởng không có gì xảy ra.
 */

export type HanhDong = 'INSERT' | 'UPDATE' | 'DELETE' | string

const TEN_BANG: Record<string, string> = {
  viec: 'việc', du_an: 'dự án', nguoi: 'người dùng', khach_hang: 'khách hàng',
  ho_so_du_an: 'hồ sơ La bàn', de_xuat_lich: 'đề xuất lịch', kpi: 'KPI',
  phien_chat: 'phiên chat', tien_trinh: 'tiến trình chạy', agent: 'agent',
  chuan_skill: 'chuẩn nghề', bai_hoc: 'bài học', thanh_vien_du_an: 'thành viên dự án',
  han_muc_ai: 'hạn mức AI', muc_ho_so: 'mục hồ sơ', agent_du_an: 'agent của dự án',
}

const TEN_HANH_DONG: Record<string, string> = {
  INSERT: 'Thêm', UPDATE: 'Sửa', DELETE: 'Xoá',
}

export function nhanBang(b: string): string {
  return TEN_BANG[b] ?? b
}

export function nhanHanhDong(h: HanhDong): string {
  return TEN_HANH_DONG[h.toUpperCase()] ?? h
}

export function cauNhatKy(bang: string, hanhDong: HanhDong, boiAgent: boolean): string {
  return `${nhanHanhDong(hanhDong)} ${nhanBang(bang)}${boiAgent ? ' (AI làm)' : ''}`
}

/** Nhóm theo ngày, mới nhất trước, để màn hình chia mục cho dễ đọc. */
export function gomTheoNgay<T extends { tao_luc: string }>(
  ds: T[],
): { ngay: string; dong: T[] }[] {
  const m = new Map<string, T[]>()
  for (const d of ds) {
    const ngay = d.tao_luc.slice(0, 10)
    const c = m.get(ngay)
    if (c) c.push(d); else m.set(ngay, [d])
  }
  return [...m.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([ngay, dong]) => ({ ngay, dong }))
}

export function nhanNgayNhatKy(ngay: string, homNay: string): string {
  if (ngay === homNay) return 'Hôm nay'
  const h = new Date(`${homNay}T00:00:00Z`)
  h.setUTCDate(h.getUTCDate() - 1)
  if (ngay === h.toISOString().slice(0, 10)) return 'Hôm qua'
  const [n, t, g] = ngay.split('-')
  return `${g}/${t}/${n}`
}

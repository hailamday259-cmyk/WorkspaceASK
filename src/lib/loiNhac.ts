/**
 * Dựng khối chữ dán thêm vào prompt, từ các bài học Kaizen đang được duyệt.
 *
 * Để riêng một file, không nằm trong queries.ts, vì đây là hàm thuần: không
 * đụng mạng, không đụng Supabase. Nhờ thế chạy test được mà không phải dựng cả
 * client lên, và dùng lại được ở bất cứ đâu cần ghép prompt.
 */

export interface BaiHocNgan {
  noi_dung: string
  vi_du_sai?: string | null
  vi_du_dung?: string | null
}

export const MO_DAU = 'Những lỗi dưới đây đã gặp ở các bài trước. Tránh lặp lại:'

export function dungLoiNhac(ds: BaiHocNgan[]): string {
  // Bỏ bài học rỗng hoặc chỉ có khoảng trắng: dán một dòng trống vào prompt
  // thì vô nghĩa, mà lại làm lệch số thứ tự của các luật còn lại.
  const sach = ds.filter((b) => b.noi_dung?.trim())
  if (!sach.length) return ''
  return (
    `${MO_DAU}\n\n` +
    sach
      .map((b, i) => {
        let t = `${i + 1}. ${b.noi_dung.trim()}`
        if (b.vi_du_sai?.trim()) t += `\n   Sai:  ${b.vi_du_sai.trim()}`
        if (b.vi_du_dung?.trim()) t += `\n   Đúng: ${b.vi_du_dung.trim()}`
        return t
      })
      .join('\n')
  )
}

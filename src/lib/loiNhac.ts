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

/**
 * Cắt lấy mục "## Đạt khi" trong nội dung chuẩn.
 *
 * Người làm cần đúng mục này khi bắt tay vào việc: đó là thứ sẽ bị chấm. Cả
 * bản chuẩn thì dài 5.000 ký tự, dán hết vào prompt là loãng và tốn tiền.
 */
export function layPhanDatKhi(noiDung: string): string {
  const khuc = noiDung.split(/^## /m)
  for (const k of khuc.slice(1)) {
    const i = k.indexOf('\n')
    if (k.slice(0, i).trim() === 'Đạt khi') return k.slice(i + 1).trim()
  }
  return ''
}

/**
 * Khối chữ hoàn chỉnh để dán vào bất kỳ model nào trước khi bắt tay làm việc:
 * tiêu chí đạt của bước, cộng các luật đã rút ra từ những lần làm sai trước.
 *
 * Trả chuỗi rỗng khi không có gì để nhắc — để giao diện khỏi hiện một khung
 * trống rồi người dùng tưởng là hỏng.
 */
export function dungLoiNhacDayDu(
  tenBuoc: string,
  noiDungChuan: string,
  baiHoc: BaiHocNgan[],
): string {
  const datKhi = layPhanDatKhi(noiDungChuan)
  const luat = dungLoiNhac(baiHoc)
  if (!datKhi && !luat) return ''
  const phan = [`Việc này bị chấm theo chuẩn "${tenBuoc}".`]
  if (datKhi) phan.push(`\n# Đạt khi\n${datKhi}`)
  if (luat) phan.push(`\n# ${luat}`)
  return phan.join('\n')
}

/** Bước này có phải bước AI làm không. Đọc dòng "Ai làm:" trong nội dung chuẩn. */
export function aiLamDuoc(noiDung: string): boolean {
  const m = noiDung.match(/^Ai làm: (.+)$/m)
  return !!m && /^AI làm/.test(m[1].trim())
}

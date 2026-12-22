/**
 * Kiểm phần rút gọn kết quả công cụ thành một dòng tiến trình.
 *
 * Dữ liệu vào ở đây là hình dạng THẬT mà web.ts trả về (KetQuaTai), không phải
 * hình dạng tự nghĩ ra. Bản test đầu tiên dùng tên trường tưởng tượng nên nó
 * xanh trong khi bộ tóm tắt báo mọi trang là "0 ký tự".
 */
import { tomTatKetQua } from '../buoc.ts'
import { taiTrang } from '../web.ts'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

/** Đúng hình dạng KetQuaTai. */
const trang = (p: Record<string, unknown>) => ({
  url: 'https://vi-du.com/', ma: 200, chuoi_chuyen_huong: [], loai: 'text/html',
  dai: null, cat_bot: false, noi_dung: null, loi: null, ...p,
})

{
  const r = tomTatKetQua('tai_trang', trang({ ma: 200, dai: 1234, noi_dung: 'x'.repeat(1234) }))
  la('tải trang: nêu mã', r.tom_tat.includes('200'), r.tom_tat)
  la('tải trang: nêu độ dài', r.tom_tat.includes('1.234'), r.tom_tat)
  la('tải trang được thì không đánh dấu hỏng', r.hong === false)
  la('không nhét cả nội dung vào tiến trình', r.tom_tat.length < 100, `dài ${r.tom_tat.length}`)
}
{
  // Không có trường dai thì phải tự đếm noi_dung, đừng báo 0.
  const r = tomTatKetQua('tai_trang', trang({ dai: null, noi_dung: 'y'.repeat(57) }))
  la('thiếu dai thì đếm noi_dung', r.tom_tat.includes('57'), r.tom_tat)
}
{
  const r = tomTatKetQua('tai_trang', trang({ ma: 404 }))
  la('mã 404 vẫn là một phát hiện, không phải bước hỏng', r.hong === false, r.tom_tat)
  la('mã 404 được nêu', r.tom_tat.includes('404'), r.tom_tat)
}
{
  const r = tomTatKetQua('tai_trang', trang({
    ma: 200, dai: 10, chuoi_chuyen_huong: [{ tu: 'a', ma: 301, toi: 'b' }],
  }))
  la('nêu số lần chuyển hướng', r.tom_tat.includes('1 lần chuyển hướng'), r.tom_tat)
}
{
  const r = tomTatKetQua('tai_trang', trang({ cat_bot: true, dai: 120000 }))
  la('nói rõ khi nội dung bị cắt bớt', r.tom_tat.includes('cắt bớt'), r.tom_tat)
}
{
  const r = tomTatKetQua('tai_trang', trang({ ma: null, loi: 'Không tải địa chỉ nội bộ.' }))
  la('công cụ báo lỗi thì đánh dấu hỏng', r.hong === true)
  la('giữ nguyên lời báo lỗi', r.tom_tat.includes('nội bộ'), r.tom_tat)
}
{
  const r = tomTatKetQua('robots_sitemap', {
    robots: trang({ noi_dung: 'User-agent: *' }),
    sitemap: trang({ noi_dung: '' }),
  })
  la('nói rõ có robots', r.tom_tat.includes('robots.txt có'), r.tom_tat)
  la('nói rõ không có sitemap', r.tom_tat.includes('sitemap.xml không có'), r.tom_tat)
}
{
  const r = tomTatKetQua('bon_bien_the', [
    trang({ noi_dung: 'a' }), trang({ noi_dung: 'b' }),
    trang({ loi: 'hỏng' }), trang({ noi_dung: null }),
  ])
  la('bốn biến thể: đếm đủ số lần thử', r.tom_tat.includes('4 biến thể'), r.tom_tat)
  la('bốn biến thể: đếm đúng số biến thể sống', r.tom_tat.includes('2 biến thể trả nội dung'), r.tom_tat)
}
{
  const r = tomTatKetQua('khong_co', { loi: 'Không có công cụ tên khong_co.' })
  la('công cụ lạ bị đánh dấu hỏng', r.hong === true)
}
{
  const r = tomTatKetQua('la', { a: 'y'.repeat(900) })
  la('kết quả lạ vẫn bị cắt ngắn', r.tom_tat.length <= 201, `dài ${r.tom_tat.length}`)
}

// Chốt cuối: lấy hình dạng từ chính web.ts chứ không chép tay, để nếu KetQuaTai
// đổi tên trường thì test này đỏ chứ không âm thầm sai.
{
  const that = await taiTrang('https://khong-ton-tai-that-su.vi-du/', 'khong-ton-tai-that-su.vi-du')
  const r = tomTatKetQua('tai_trang', that)
  la('kết quả thật từ web.ts được tóm tắt, không ra rỗng', r.tom_tat.length > 0, r.tom_tat)
  la('tên miền không phân giải được thì báo hỏng', r.hong === true, r.tom_tat)
}

console.log(`tiến trình: ${dau} đậu, ${hong} hỏng`)
if (hong) Deno.exit(1)

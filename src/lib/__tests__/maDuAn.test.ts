/**
 * Kiểm phần đặt mã dự án và gộp tên, khi AI đề xuất tạo dự án mới.
 *
 * Hai lỗi hại nhất: trùng mã (hỏng dữ liệu), và gộp nhầm hai dự án khác
 * nhau làm một (việc của khách này rơi sang khách kia).
 */
import { DAI_NHAT, gomHoiLai, gomTenDuAnMoi, khoaTen, maTuTenDuAn } from '../agent/maDuAn'

let dau = 0, hong = 0
const la = (t: string, ok: boolean, ct = '') => {
  if (ok) { dau++; return }
  hong++; console.error(`HỎNG: ${t}${ct ? ' — ' + ct : ''}`)
}

// ------------------------------------------------------------ đặt mã
la('mã viết hoa không dấu', maTuTenDuAn('Dự án Một') === 'DUANMOT', String(maTuTenDuAn('Dự án Một')))
la('bỏ ký tự lạ', maTuTenDuAn('Khách A & B (2026)') === 'KHACHAB2026', String(maTuTenDuAn('Khách A & B (2026)')))
la('giữ số', maTuTenDuAn('Beta 24') === 'BETA24')
la('cắt theo giới hạn', (maTuTenDuAn('abcdefghijklmnopqrst') ?? '').length === DAI_NHAT,
   String(maTuTenDuAn('abcdefghijklmnopqrst')))
la('tên toàn ký tự lạ thì trả null, KHÔNG bịa mã', maTuTenDuAn('«»—') === null)
la('tên rỗng thì trả null', maTuTenDuAn('   ') === null)

// ------------------------------------------------------------ tránh trùng
la('trùng thì thêm số', maTuTenDuAn('Beta', ['BETA']) === 'BETA2', String(maTuTenDuAn('Beta', ['BETA'])))
la('trùng tiếp thì tăng số', maTuTenDuAn('Beta', ['BETA', 'BETA2']) === 'BETA3')
la('so sánh KHÔNG phân biệt hoa thường', maTuTenDuAn('Beta', ['beta']) === 'BETA2')
{
  const m = maTuTenDuAn('abcdefghijklmnop', ['ABCDEFGHIJKL'])
  la('mã dài bị trùng thì vẫn trong giới hạn', (m ?? '').length <= DAI_NHAT, String(m))
  la('và vẫn khác mã cũ', m !== 'ABCDEFGHIJKL', String(m))
}
la('không chừa chỗ nào thì trả null chứ không trả mã trùng',
   maTuTenDuAn('x', Array.from({ length: 100 }, (_, i) => (i ? `X${i + 1}` : 'X'))) === null)

// ---------------------------------------------------------- gộp tên
{
  const g = gomTenDuAnMoi(['Dự án A', 'Dự án A', 'dự án a', 'DỰ ÁN A'])
  la('cùng một tên khác hoa thường chỉ ra MỘT dự án', g.length === 1, JSON.stringify(g))
  la('giữ NGUYÊN VĂN lần đầu, không trang trí lại', g[0] === 'Dự án A', g[0])
}
{
  const g = gomTenDuAnMoi(['Dự án A', 'Dự án B', 'Dự án A', 'Dự án C'])
  la('tên khác nhau thì giữ đủ', g.length === 3, JSON.stringify(g))
  la('giữ đúng thứ tự xuất hiện', g[0] === 'Dự án A' && g[1] === 'Dự án B' && g[2] === 'Dự án C')
}
la('bỏ khoảng trắng thừa hai đầu', gomTenDuAnMoi(['  Dự án A  '])[0] === 'Dự án A')
la('gộp cả khi khác số khoảng trắng giữa', gomTenDuAnMoi(['Dự  án A', 'Dự án A']).length === 1)
la('tên rỗng thì bỏ', gomTenDuAnMoi(['', '   ', 'A']).length === 1)
la('danh sách rỗng thì ra rỗng', gomTenDuAnMoi([]).length === 0)
// Hai khách khác nhau KHÔNG được gộp, dù tên gần giống.
la('tên gần giống vẫn là hai dự án', gomTenDuAnMoi(['Dự án A', 'Dự án AB']).length === 2)

// -------------------------------------------------------- gộp hỏi lại
{
  const h = gomHoiLai([
    'Không tìm thấy dự án «A».', 'Không tìm thấy dự án «A».',
    'Không tìm thấy dự án «B».', 'Không tìm thấy dự án «A».',
  ])
  la('dòng trùng chỉ còn một', h.length === 2, JSON.stringify(h))
  la('giữ đúng thứ tự lần đầu', h[0].includes('«A»') && h[1].includes('«B»'))
}
la('dòng rỗng thì bỏ', gomHoiLai(['', '  ', 'x']).length === 1)
la('rỗng thì ra rỗng', gomHoiLai([]).length === 0)

console.log(`\nmaDuAn: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

// ------------------------------------- khoá tra ngược phải khớp với lúc gộp
{
  const ten = ['Dự án A', 'dự án  a', 'DỰ ÁN A']
  const g = gomTenDuAnMoi(ten)
  la('gộp ra một dự án', g.length === 1)
  la('mọi cách viết đều tra về CÙNG một khoá',
     ten.every((t) => khoaTen(t) === khoaTen(g[0])), ten.map(khoaTen).join(' | '))
  la('hai dự án khác nhau thì khoá khác nhau', khoaTen('Dự án A') !== khoaTen('Dự án B'))
}

console.log(`maDuAn (khoá): ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

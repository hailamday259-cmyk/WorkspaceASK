/**
 * Kiểm phần trải việc theo khoảng thời gian.
 *
 * Chỗ dễ sai mà hại nhất: lặng lẽ BỎ BỚT việc khi khoảng ngắn hơn số việc.
 * Người ta giao 20 việc, app tạo 10, không báo gì — sai mà không ai thấy.
 */
import { ngayLamViec, traiViec } from '../agent/traiNgay'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const ok = (r: ReturnType<typeof traiViec>): string[] => Array.isArray(r) ? r : []

// 2027-01-04 là thứ Hai. 04..15 là hai tuần làm việc đủ (10 ngày).
la('bỏ cuối tuần', ngayLamViec('2027-01-04', '2027-01-15').length === 10,
   String(ngayLamViec('2027-01-04', '2027-01-15').length))
la('giữ cuối tuần khi được bảo', ngayLamViec('2027-01-04', '2027-01-15', false).length === 12)
la('không có thứ Bảy trong danh sách',
   !ngayLamViec('2027-01-04', '2027-01-15').includes('2027-01-09'))
la('một ngày duy nhất vẫn ra một ngày', ngayLamViec('2027-01-04', '2027-01-04').length === 1)

// ------------------------------------------------- trải đều, đúng cảnh dùng
{
  const r = ok(traiViec(5, '2027-01-04', '2027-01-15'))
  la('5 việc ra 5 hạn', r.length === 5, String(r.length))
  la('KHÔNG dồn hết vào một ngày', new Set(r).size === 5, r.join(','))
  la('việc đầu rơi đúng ngày đầu', r[0] === '2027-01-04', r[0])
  la('việc cuối nằm trong khoảng', r[4] <= '2027-01-15' && r[4] >= '2027-01-04', r[4])
  la('rải sang cả tuần thứ hai', r.some((d) => d >= '2027-01-11'), r.join(','))
  la('xếp theo thứ tự tăng dần', [...r].sort().join() === r.join())
  la('không rơi vào cuối tuần',
     r.every((d) => { const t = new Date(d + 'T00:00:00Z').getUTCDay(); return t !== 0 && t !== 6 }),
     r.join(','))
}

// --------------- việc NHIỀU HƠN ngày: xếp dồn, TUYỆT ĐỐI không bỏ bớt việc
{
  const r = ok(traiViec(25, '2027-01-04', '2027-01-08'))
  la('giao 25 việc thì ra ĐỦ 25 hạn, không bỏ bớt', r.length === 25, String(r.length))
  la('chỉ dùng 5 ngày làm việc có thật', new Set(r).size === 5, String(new Set(r).size))
  la('chia đều, mỗi ngày 5 việc',
     [...new Set(r)].every((d) => r.filter((x) => x === d).length === 5))
}

// ------------------------------------------------------------ một việc
la('1 việc trong khoảng thì rơi ngày đầu',
   ok(traiViec(1, '2027-01-04', '2027-01-15'))[0] === '2027-01-04')

// ------------------------------------------------------------ ca hỏng
{
  const n = (r: ReturnType<typeof traiViec>) => (Array.isArray(r) ? '' : r.loi)
  la('ngày đầu sau ngày cuối thì báo lỗi, không tráo',
     /sau ngày kết thúc/.test(n(traiViec(3, '2027-01-15', '2027-01-04'))))
  la('ngày sai dạng thì báo lỗi', /YYYY-MM-DD/.test(n(traiViec(3, '15/01/2027', '2027-01-20'))))
  la('ngày không có thật thì báo lỗi', /YYYY-MM-DD/.test(n(traiViec(3, '2027-02-30', '2027-03-05'))))
  la('số việc 0 thì báo lỗi', /từ 1 trở lên/.test(n(traiViec(0, '2027-01-04', '2027-01-15'))))
  la('số việc lẻ thì báo lỗi', /từ 1 trở lên/.test(n(traiViec(2.5, '2027-01-04', '2027-01-15'))))
  // 2027-01-09 và 10 là thứ Bảy, Chủ nhật.
  la('cả khoảng rơi vào cuối tuần thì NÓI RÕ, không trả rỗng lặng lẽ',
     /không có ngày làm việc nào/.test(n(traiViec(3, '2027-01-09', '2027-01-10'))))
}

console.log(`\ntrải ngày: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

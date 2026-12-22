/**
 * Kiểm phần đọc tham số trong địa chỉ.
 *
 * Chỗ dễ sai: bộ định tuyến so cả tham số với tên trang, thấy khác là viết đè
 * — màn Khách hàng vừa đặt ?khach=... là bị xoá ngay, bấm Mở không ra gì.
 */
import { duongDan, tachHash, thamSoHash } from '../diaChi'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

la('đường không tham số', tachHash('#/du-an').duong === 'du-an')
la('đường có tham số thì CẮT trước dấu ?',
   tachHash('#/du-an?khach=abc').duong === 'du-an', tachHash('#/du-an?khach=abc').duong)
la('lấy đúng giá trị tham số', thamSoHash('khach', '#/du-an?khach=abc') === 'abc')
la('tham số không có thì null', thamSoHash('khach', '#/du-an') === null)
la('nhiều tham số', thamSoHash('b', '#/x?a=1&b=2') === '2')
la('giá trị có dấu được giải mã',
   thamSoHash('ten', '#/x?ten=S%C3%A0n%20g%E1%BB%97') === 'Sàn gỗ',
   String(thamSoHash('ten', '#/x?ten=S%C3%A0n%20g%E1%BB%97')))
la('hash rỗng thì đường rỗng', tachHash('').duong === '')
la('chỉ có #/ thì đường rỗng', tachHash('#/').duong === '')
la('thiếu # vẫn đọc được', tachHash('du-an?khach=abc').duong === 'du-an')
la('dấu ? mà không có gì sau', tachHash('#/du-an?').duong === 'du-an')

la('dựng địa chỉ có tham số', duongDan('du-an', { khach: 'abc' }) === '#/du-an?khach=abc')
la('bỏ tham số rỗng', duongDan('du-an', { khach: '' }) === '#/du-an')
la('bỏ tham số null', duongDan('du-an', { khach: null }) === '#/du-an')
la('không tham số nào', duongDan('du-an') === '#/du-an')
la('mã hoá giá trị có dấu cách',
   duongDan('x', { ten: 'a b' }) === '#/x?ten=a+b', duongDan('x', { ten: 'a b' }))
// Dựng rồi đọc lại phải ra đúng cái đã đặt.
la('dựng rồi đọc lại khớp nhau',
   thamSoHash('khach', duongDan('du-an', { khach: 'id-có-dấu' })) === 'id-có-dấu')

console.log(`địa chỉ: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

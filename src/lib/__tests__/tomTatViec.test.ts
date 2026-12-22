/**
 * Kiểm mấy con số trên đầu màn dự án.
 *
 * Đáng kiểm vì bản mẫu đóng cứng "9 việc trễ" — một con số sai nằm ngay chỗ
 * dễ tin nhất. Thà hiện 0 còn hơn hiện 9 khi chẳng có việc nào.
 */
import { tomTatViec } from '../tomTatViec'
import type { TaskHinh } from '../ganDuLieu'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const v = (x: Partial<TaskHinh> = {}): TaskHinh => ({
  code: 'V-1', name: 'Việc', group: 'Nhóm', owner: 'Ai đó',
  start: 1, end: 10, status: 'chua_lam', ...x,
})

// --------------------------------------------------------------- rỗng
const r = tomTatViec([], 15)
la('danh sách rỗng: mọi số là 0',
   r.tre === 0 && r.dangChay === 0 && r.xong === 0 && r.tong === 0,
   JSON.stringify(r))

// ---------------------------------------------------------------- trễ
la('quá hạn mà chưa làm thì tính trễ',
   tomTatViec([v({ end: 10, status: 'chua_lam' })], 15).tre === 1)
la('quá hạn mà đang làm vẫn tính trễ',
   tomTatViec([v({ end: 10, status: 'dang_lam' })], 15).tre === 1)
la('quá hạn mà AI đang chạy vẫn tính trễ',
   tomTatViec([v({ end: 10, status: 'ai_dang_chay' })], 15).tre === 1)
la('quá hạn mà đã xong thì KHÔNG trễ',
   tomTatViec([v({ end: 10, status: 'xong' })], 15).tre === 0)
la('quá hạn mà đã huỷ thì KHÔNG trễ',
   tomTatViec([v({ end: 10, status: 'huy' })], 15).tre === 0)

// Hạn là hết ngày đó: đúng ngày hạn chưa trễ. Nhầm chỗ này là sáng nào mở máy
// cũng thấy một đống việc "trễ" trong khi còn nguyên ngày để làm.
la('đúng ngày hạn thì chưa trễ',
   tomTatViec([v({ end: 15 })], 15).tre === 0)
la('hạn ngày mai thì chưa trễ',
   tomTatViec([v({ end: 16 })], 15).tre === 0)

// ---------------------------------------------------- đang chạy và xong
la('đếm đúng việc AI đang chạy',
   tomTatViec([v({ status: 'ai_dang_chay' }), v({ status: 'ai_dang_chay' }), v()], 15).dangChay === 2)
la('đếm đúng việc đã xong',
   tomTatViec([v({ status: 'xong' }), v()], 15).xong === 1)
la('đang dừng không tính là đang chạy',
   tomTatViec([v({ status: 'dang_dung' })], 15).dangChay === 0)
la('chờ người không tính là đang chạy',
   tomTatViec([v({ status: 'cho_nguoi' })], 15).dangChay === 0)

// --------------------------------------------------------------- tổng
la('tổng đếm mọi việc, kể cả đã huỷ',
   tomTatViec([v(), v({ status: 'xong' }), v({ status: 'huy' })], 15).tong === 3)

// Một việc vừa trễ vừa đang chạy phải được đếm ở CẢ HAI ô, không phải chọn một.
const hai = tomTatViec([v({ end: 5, status: 'ai_dang_chay' })], 20)
la('một việc có thể vừa trễ vừa đang chạy',
   hai.tre === 1 && hai.dangChay === 1, JSON.stringify(hai))

// ------------------------------------------------------------- lẫn lộn
const nhieu = tomTatViec([
  v({ end: 5, status: 'chua_lam' }),    // trễ
  v({ end: 5, status: 'dang_lam' }),    // trễ
  v({ end: 5, status: 'xong' }),        // xong, không trễ
  v({ end: 25, status: 'ai_dang_chay' }), // đang chạy, chưa trễ
  v({ end: 25, status: 'chua_lam' }),
], 20)
la('đếm đúng trên danh sách lẫn lộn',
   nhieu.tre === 2 && nhieu.xong === 1 && nhieu.dangChay === 1 && nhieu.tong === 5,
   JSON.stringify(nhieu))

console.log(`tóm tắt việc: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

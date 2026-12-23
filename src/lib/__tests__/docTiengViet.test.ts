/** Kiểm parser tiếng Việt. Chạy: npm run test:agent */

import { docCau, docNgay } from '../agent/docTiengViet'
import { kiemYDinh, tenMien } from '../agent/yDinh'
import { khongDau, locTheoTen } from '../agent/khopTen'
import { doLoiHam, loiDocDuoc } from '../loiHam'
import type { YDinhTaoViec } from '../agent/yDinh'

let pass = 0, fail = 0
const loi: string[] = []
function test(ten: string, fn: () => void) {
  try { fn(); pass++; console.log(`  PASS  ${ten}`) }
  catch (e) {
    fail++
    const m = e instanceof Error ? e.message : String(e)
    loi.push(`${ten}: ${m}`)
    console.log(`  FAIL  ${ten}\n        ${m}`)
  }
}
/**
 * Bản async của test. Phải có riêng: `test` ở trên gọi fn() rồi bắt lỗi đồng
 * bộ, nên một hàm async ném lỗi chỉ trả về promise bị từ chối — try/catch
 * không thấy gì và phép kiểm XANH dù nó hỏng.
 */
async function testA(ten: string, fn: () => Promise<void>) {
  try { await fn(); pass++; console.log(`  PASS  ${ten}`) }
  catch (e) {
    fail++
    const m = e instanceof Error ? e.message : String(e)
    loi.push(`${ten}: ${m}`)
    console.log(`  FAIL  ${ten}\n        ${m}`)
  }
}
function bang<T>(thuc: T, mong: T, gc = '') {
  const a = JSON.stringify(thuc), b = JSON.stringify(mong)
  if (a !== b) throw new Error(`${gc} — nhận ${a}, mong ${b}`)
}
function dung(dk: boolean, gc: string) { if (!dk) throw new Error(gc) }

// 2026-12-21 là thứ Hai.
const T2 = '2026-12-21'
const viec = (cau: string, homNay = T2) => {
  const r = docCau(cau, homNay)
  return r.yDinh[0] as YDinhTaoViec
}

console.log('\n=== 1. Đọc ngày ===')

test('hôm nay', () => bang(docNgay('làm hôm nay', T2), T2))
test('ngày mai', () => bang(docNgay('xong ngày mai', T2), '2026-12-22'))
test('ngày dd/mm', () => bang(docNgay('trước 25/12', T2), '2026-12-25'))
test('ngày dd/mm/yyyy', () => bang(docNgay('hạn 05/01/2027', T2), '2027-01-05'))
test('ngày đã qua trong năm thì hiểu là năm sau', () =>
  bang(docNgay('trước 05/01', T2), '2027-01-05'))
test('thứ 6 tuần này', () => bang(docNgay('trước thứ 6', T2), '2026-12-25'))
test('thứ 2 khi hôm nay là thứ 2 = thứ 2 tới', () =>
  bang(docNgay('thứ 2', T2), '2026-12-28'))
test('chủ nhật', () => bang(docNgay('chủ nhật', T2), '2026-12-27'))
test('thứ 4 tuần sau', () => bang(docNgay('thứ 4 tuần sau', T2), '2026-12-30'))
test('cuối tuần này = thứ Sáu', () => bang(docNgay('cuối tuần này', T2), '2026-12-25'))
test('tuần sau (không nói thứ) = hết thứ Sáu tuần sau', () =>
  bang(docNgay('tuần sau', T2), '2027-01-01'))
test('cuối tháng', () => bang(docNgay('cuối tháng', T2), '2026-12-31'))
test('không có mốc nào thì trả null, KHÔNG đoán bừa', () =>
  bang(docNgay('viết bài cho Dự án B', T2), null))
test('ngày vô lý 45/13 bị bỏ qua', () =>
  bang(docNgay('ngày 45/13', T2), null))
test('đọc ngày không phụ thuộc dấu tiếng Việt', () =>
  bang(docNgay('truoc thu 6', T2), '2026-12-25'))

console.log('\n=== 2. Giao việc ===')

test('câu cơ bản: việc + dự án + hạn', () => {
  const v = viec('viết 3 bài cho Dự án B trước thứ 6')
  bang(v.loai, 'tao_viec')
  bang(v.so_luong, 3)
  bang(v.du_an, 'Dự án B')
  bang(v.han, '2026-12-25')
  dung(v.ten.toLowerCase().includes('viết'), `tên việc lạ: ${v.ten}`)
})

test('số lượng viết bằng chữ', () => bang(viec('viết năm bài cho Dự án B').so_luong, 5))
test('không nói số lượng thì là 1', () => bang(viec('audit technical cho dự án B').so_luong, 1))
test('số lượng vô lý bị chặn', () => bang(viec('viết 999 bài cho Dự án B').so_luong, 1))

test('giờ nói thẳng được nhận', () => {
  bang(viec('viết bài cho Dự án B mất 4 giờ').gio_uoc, 4)
  bang(viec('audit cho dự án B 8h').gio_uoc, 8)
})
test('không nói giờ thì để null, KHÔNG bịa', () =>
  bang(viec('viết bài cho Dự án B').gio_uoc, null))

test('"gấp" thành ưu tiên 1', () => bang(viec('viết bài gấp cho Dự án B').uu_tien, 1))
test('"không gấp" thành ưu tiên 5', () => bang(viec('viết bài cho Dự án B, không gấp').uu_tien, 5))
test('không nói độ gấp thì null', () => bang(viec('viết bài cho Dự án B').uu_tien, null))

test('tên dự án không nuốt cả câu phía sau', () => {
  const v = viec('viết bài cho Dự án B trước ngày mai')
  bang(v.du_an, 'Dự án B')
})
test('không nói dự án thì null', () => bang(viec('viết 2 bài').du_an, null))
test('"cho tôi" không bị nhận nhầm là dự án', () =>
  bang(viec('viết bài cho tôi').du_an, null))

test('tên việc bỏ được phần thời gian và số lượng', () => {
  const v = viec('viết 3 bài cho Dự án B trước 25/12')
  dung(!/25\/12/.test(v.ten), `tên còn ngày: ${v.ten}`)
  dung(!/\b3\b/.test(v.ten), `tên còn số lượng: ${v.ten}`)
  dung(!/dự án b/i.test(v.ten), `tên còn tên dự án: ${v.ten}`)
})

console.log('\n=== 3. Xếp lại lịch ===')

test('"xếp lại lịch" ra đúng ý định', () => {
  const r = docCau('xếp lại lịch cho tôi', T2)
  bang(r.yDinh[0].loai, 'xep_lai_lich')
})
test('"lên lịch tuần này" cũng vậy', () =>
  bang(docCau('lên lịch tuần này', T2).yDinh[0].loai, 'xep_lai_lich'))
test('xếp lại cho một dự án', () => {
  const r = docCau('xếp lại lịch dự án Dự án B', T2)
  const y = r.yDinh[0] as { loai: string; du_an?: string | null }
  bang(y.loai, 'xep_lai_lich')
  bang(y.du_an, 'Dự án B')
})

console.log('\n=== 4. Báo nghỉ ===')

test('báo nghỉ có ngày', () => {
  const r = docCau('tôi xin nghỉ thứ 5', T2)
  const y = r.yDinh[0] as { loai: string; tu_ngay?: string }
  bang(y.loai, 'bao_nghi')
  bang(y.tu_ngay, '2026-12-24')
})
test('báo nghỉ không có ngày thì hỏi lại, không đoán', () => {
  const r = docCau('tôi xin nghỉ', T2)
  bang(r.yDinh[0].loai, 'khong_hieu')
})

console.log('\n=== 5. Thà không hiểu còn hơn đoán sai ===')

test('câu rỗng', () => bang(docCau('   ', T2).yDinh[0].loai, 'khong_hieu'))
test('câu tán gẫu không thành việc', () => {
  for (const cau of ['hello', 'bạn khoẻ không', 'ok', 'cảm ơn nhé', 'thời tiết hôm nay thế nào']) {
    bang(docCau(cau, T2).yDinh[0].loai, 'khong_hieu', `"${cau}" phải là khong_hieu`)
  }
})
test('khong_hieu luôn kèm lý do đọc được', () => {
  const r = docCau('abcxyz', T2)
  const y = r.yDinh[0] as { loai: string; ly_do?: string }
  dung(!!y.ly_do && y.ly_do.length > 8, 'lý do phải nói được điều gì')
})

console.log('\n=== 6. Kết quả ổn định ===')

test('chạy hai lần cho kết quả giống hệt', () => {
  const a = docCau('viết 3 bài cho Dự án B trước thứ 6', T2)
  const b = docCau('viết 3 bài cho Dự án B trước thứ 6', T2)
  bang(JSON.stringify(a), JSON.stringify(b))
})
test('tóm tắt nói lại để xác nhận, không nói đã làm xong', () => {
  const r = docCau('viết 3 bài cho Dự án B trước thứ 6', T2)
  dung(!/đã (tạo|xong|làm)/i.test(r.tomTat), `tóm tắt hứa hẹn: ${r.tomTat}`)
  dung(r.tomTat.length > 5, 'tóm tắt quá ngắn')
})
test('luôn đánh dấu nguồn là luật', () =>
  bang(docCau('viết bài cho Dự án B', T2).nguon, 'luat'))

console.log('\n=== 7. Kiểm dữ liệu LLM trả về ===')

const y1 = (tho: unknown[]) => kiemYDinh(tho)[0] as Record<string, unknown>
const tv = (them: Record<string, unknown>) => [{ loai: 'tao_viec', ten: 'X', ...them }]

test('số lượng âm về 1', () => bang(y1(tv({ so_luong: -5 })).so_luong, 1))
test('số lượng 0 về 1', () => bang(y1(tv({ so_luong: 0 })).so_luong, 1))
test('số lượng khổng lồ bị kẹp xuống 50', () =>
  bang(y1(tv({ so_luong: 9999 })).so_luong, 50))
test('số lượng lẻ bị làm tròn xuống', () => bang(y1(tv({ so_luong: 3.7 })).so_luong, 3))

test('giờ âm thành null chứ không âm', () => bang(y1(tv({ gio_uoc: -3 })).gio_uoc, null))
test('giờ vô lý bị kẹp', () => bang(y1(tv({ gio_uoc: 1e9 })).gio_uoc, 200))

test('ưu tiên ngoài 1-5 bị bỏ', () => {
  bang(y1(tv({ uu_tien: 99 })).uu_tien, null)
  bang(y1(tv({ uu_tien: 0 })).uu_tien, null)
  bang(y1(tv({ uu_tien: 2 })).uu_tien, 2)
})

test('ngày không đúng khuôn bị bỏ, KHÔNG đoán', () => {
  bang(y1(tv({ han: 'thứ hai' })).han, null)
  bang(y1(tv({ han: '2026-13-45' })).han, '2026-13-45', 'khuôn đúng thì giữ, DB sẽ từ chối')
  bang(y1(tv({ han: '2026-12-25' })).han, '2026-12-25')
})

test('tên việc rỗng thành khong_hieu chứ không tạo việc trắng', () => {
  const r = kiemYDinh([{ loai: 'tao_viec', ten: '   ' }])
  bang(r[0].loai, 'khong_hieu')
})

test('loại ý định lạ bị bỏ hẳn', () => {
  bang(kiemYDinh([{ loai: 'xoa_het_du_lieu' }]).length, 0)
  bang(kiemYDinh([{ loai: 'bay_gio_an_trua', ten: 'X' }]).length, 0)
})

test('đầu vào không phải mảng không làm vỡ', () => {
  bang(kiemYDinh(null).length, 0)
  bang(kiemYDinh('rác').length, 0)
  bang(kiemYDinh({ loai: 'tao_viec' }).length, 0)
  bang(kiemYDinh([null, undefined, 42, 'x']).length, 0)
})

test('báo nghỉ ngày ngược bị đảo lại thay vì từ chối', () => {
  const r = kiemYDinh([{ loai: 'bao_nghi', tu_ngay: '2026-12-30', den_ngay: '2026-12-25' }])
  const y = r[0] as { tu_ngay: string; den_ngay: string }
  bang(y.tu_ngay, '2026-12-25')
  bang(y.den_ngay, '2026-12-30')
})

test('báo nghỉ thiếu ngày thành khong_hieu', () =>
  bang(kiemYDinh([{ loai: 'bao_nghi', tu_ngay: 'mai' }])[0].loai, 'khong_hieu'))

test('chỉ có tu_ngay thì den_ngay bằng tu_ngay', () => {
  const y = kiemYDinh([{ loai: 'bao_nghi', tu_ngay: '2026-12-25' }])[0] as { den_ngay: string }
  bang(y.den_ngay, '2026-12-25')
})

/* ---------------- giao việc cho AI, và làm sạch tên miền ---------------- */

test('tên miền: bỏ https và www', () => bang(tenMien('https://www.Vi-Du.com/en/blog/'), 'vi-du.com'))
test('tên miền: bỏ đường dẫn', () => bang(tenMien('vi-du.com/a/b?c=1#d'), 'vi-du.com'))
test('tên miền: bỏ cổng', () => bang(tenMien('vi-du.com:8443'), 'vi-du.com'))
test('tên miền: giữ tên miền con', () => bang(tenMien('new.vi-du.com'), 'new.vi-du.com'))
test('tên miền: chuỗi rỗng về null', () => bang(tenMien(''), null))
test('tên miền: không có chấm thì về null', () => bang(tenMien('localhost'), null))
test('tên miền: số không phải tên miền', () => bang(tenMien(123), null))
test('tên miền: null vẫn là null', () => bang(tenMien(null), null))
test('tên miền: có khoảng trắng thì về null', () => bang(tenMien('vi du.com'), null))

test('giao_ai được nhận và làm sạch tên miền', () => {
  const y = kiemYDinh([{ loai: 'giao_ai', ten: 'Audit technical', ten_mien: 'https://vi-du.com/x' }])
  bang(y.length, 1)
  dung(y[0].loai === 'giao_ai', 'phải là giao_ai')
  if (y[0].loai === 'giao_ai') {
    bang(y[0].ten, 'Audit technical')
    bang(y[0].ten_mien, 'vi-du.com')
  }
})
test('giao_ai thiếu tên miền vẫn nhận, để hệ thống hỏi lại', () => {
  const y = kiemYDinh([{ loai: 'giao_ai', ten: 'Audit', ten_mien: null }])
  dung(y[0].loai === 'giao_ai', 'phải là giao_ai')
  if (y[0].loai === 'giao_ai') bang(y[0].ten_mien, null)
})
test('bảo AI làm mà không rõ việc nào thì thành khong_hieu', () => {
  const y = kiemYDinh([{ loai: 'giao_ai', ten_mien: 'vi-du.com' }])
  bang(y[0].loai, 'khong_hieu')
})
test('giao_ai: tên miền hỏng thì về null chứ không đoán', () => {
  const y = kiemYDinh([{ loai: 'giao_ai', ten: 'X', ten_mien: 'vi du .com' }])
  dung(y[0].loai === 'giao_ai', 'phải là giao_ai')
  if (y[0].loai === 'giao_ai') bang(y[0].ten_mien, null)
})

/* ------------------------ khớp tên việc để giao cho AI ------------------ */

const dsV = [
  { ten: 'Audit technical' },
  { ten: 'Audit technical nâng cao' },
  { ten: 'Viết bài chuẩn SEO' },
  { ten: 'Lên kế hoạch tổng thể' },
]
test('bỏ dấu để khớp', () => bang(khongDau('Lên Kế Hoạch Tổng Thể'), 'len ke hoach tong the'))
test('đ thành d', () => bang(khongDau('Đẩy'), 'day'))
test('gộp khoảng trắng thừa', () => bang(khongDau('  a   b  '), 'a b'))
test('khớp đúng hẳn thì KHÔNG lấy thêm việc khớp một phần', () => {
  const r = locTheoTen(dsV, 'audit technical')
  bang(r.length, 1)
  bang(r[0].ten, 'Audit technical')
})
test('khớp một phần khi không có việc nào trùng hẳn', () => {
  const r = locTheoTen(dsV, 'viết bài')
  bang(r.length, 1)
  bang(r[0].ten, 'Viết bài chuẩn SEO')
})
test('nhiều việc cùng khớp thì trả về cả hai, để bên gọi hỏi lại', () => {
  bang(locTheoTen(dsV, 'audit').length, 2)
})
test('không khớp gì thì rỗng', () => bang(locTheoTen(dsV, 'xyz').length, 0))
test('chuỗi rỗng không khớp bừa cả danh sách', () => bang(locTheoTen(dsV, '   ').length, 0))

/* -------------- bộ luật dự phòng hiểu câu giao việc cho AI -------------- */

test('cho AI chạy việc X trên tên miền', () => {
  const r = docCau('cho AI chạy việc audit technical trên vi-du.com', T2)
  bang(r.yDinh.length, 1)
  bang(r.yDinh[0].loai, 'giao_ai')
  if (r.yDinh[0].loai === 'giao_ai') {
    bang(r.yDinh[0].ten, 'audit technical')
    bang(r.yDinh[0].ten_mien, 'vi-du.com')
  }
})
test('nhận cả địa chỉ đầy đủ có https và đường dẫn', () => {
  const r = docCau('giao việc viết brief cho model làm trên https://new.vi-du.com/en/blog/', T2)
  if (r.yDinh[0].loai === 'giao_ai') bang(r.yDinh[0].ten_mien, 'new.vi-du.com')
  else dung(false, 'phải là giao_ai')
})
test('không nói tên miền thì để null chứ không đoán', () => {
  const r = docCau('cho model chạy việc audit technical', T2)
  if (r.yDinh[0].loai === 'giao_ai') bang(r.yDinh[0].ten_mien, null)
  else dung(false, 'phải là giao_ai')
})
test('bảo AI làm mà không nói việc nào thì hỏi lại', () => {
  const r = docCau('cho AI chạy đi', T2)
  bang(r.yDinh[0].loai, 'khong_hieu')
})
test('"tạo 3 việc cho AI làm" là tạo việc, KHÔNG phải chạy ngay', () => {
  const r = docCau('tạo 3 việc viết bài cho AI làm', T2)
  bang(r.yDinh[0].loai, 'tao_viec')
})
test('"viết bài bằng AI" là tạo việc, không phải lệnh chạy', () => {
  const r = docCau('tạo việc viết bài bằng AI cho dự án A', T2)
  bang(r.yDinh[0].loai, 'tao_viec')
})
test('"giao cho model xếp lại lịch" vẫn là xếp lại lịch', () => {
  const r = docCau('giao cho model xếp lại lịch tuần này', T2)
  bang(r.yDinh[0].loai, 'xep_lai_lich')
})
test('câu xin nghỉ không bị nhầm thành giao AI', () => {
  const r = docCau('tôi xin nghỉ thứ 5', T2)
  bang(r.yDinh[0].loai, 'bao_nghi')
})

/* ------------- moi lý do thật ra khỏi lỗi của Edge Function ------------- */

const R = (chu: string) => new Response(chu, { status: 500 })

await testA('đọc {loi} trong thân Response', async () => {
  const m = await doLoiHam({ message: 'non-2xx', context: R('{"loi":"hết hạn mức"}') })
  bang(m, 'hết hạn mức')
})
await testA('đọc {error} trong thân Response', async () => {
  bang(await doLoiHam({ message: 'x', context: R('{"error":"service asleep"}') }), 'service asleep')
})
await testA('thân không phải JSON thì lấy nguyên chữ', async () => {
  const m = await doLoiHam({ message: 'x', context: R('Application failed to respond') })
  bang(m, 'Application failed to respond')
})
await testA('thân rỗng thì về câu chung', async () => {
  bang(await doLoiHam({ message: 'non-2xx', context: R('') }), 'non-2xx')
})
await testA('thân quá dài bị cắt', async () => {
  const m = await doLoiHam({ message: 'x', context: R('z'.repeat(900)) })
  dung(m.length <= 301, `dài ${m.length}`)
})
await testA('context là chuỗi sẵn cũng đọc được', async () => {
  bang(await doLoiHam({ message: 'x', context: { body: '{"loi":"sai tên miền"}' } }), 'sai tên miền')
})
await testA('context là object sẵn cũng đọc được', async () => {
  bang(await doLoiHam({ message: 'x', context: { body: { loi: 'thiếu quyền' } } }), 'thiếu quyền')
})
await testA('không có context thì về câu chung', async () => {
  bang(await doLoiHam({ message: 'mạng hỏng' }), 'mạng hỏng')
})
await testA('lỗi rỗng hoàn toàn vẫn có câu nói được', async () => {
  dung((await doLoiHam({})).length > 0, 'phải có câu gì đó')
  dung((await doLoiHam(null)).length > 0, 'null cũng phải có câu')
})
await testA('Response đọc một lần ở đây không làm hỏng lần đọc sau', async () => {
  const r = R('{"loi":"một lần"}')
  bang(await doLoiHam({ message: 'x', context: r }), 'một lần')
  bang(await r.text(), '{"loi":"một lần"}')
})

/* ---------------------------------------------- dịch lỗi cơ sở dữ liệu */
// test() nhận một HÀM và bắt lỗi ném ra, nên bọc mỗi khẳng định lại. Lần đầu
// truyền thẳng boolean: cả 9 phép đều báo "fn is not a function" — đúng là
// hỏng, nhưng hỏng ở bộ kiểm chứ không phải ở hàm được kiểm.
const kiem = (ten: string, that: boolean) =>
  test(ten, () => { if (!that) throw new Error('không đúng') })

kiem('RLS theo mã 42501 → câu tiếng Việt',
  /không đủ quyền/.test(loiDocDuoc({ code: '42501', message: 'new row violates row-level security policy' })))
kiem('RLS nhận ra cả khi chỉ có message',
  /không đủ quyền/.test(loiDocDuoc({ message: 'new row violates row-level security policy (USING expression) for table ho_so_du_an' })))
kiem('không lộ tên bảng ra câu dịch',
  !/ho_so_du_an/.test(loiDocDuoc({ code: '42501', message: 'violates row-level security policy for table ho_so_du_an' })))
kiem('có nhắc đường gỡ: nhờ quản lý mở khoá',
  /mở khoá/.test(loiDocDuoc({ code: '42501', message: 'row-level security' })))
kiem('chèn được tên việc đang làm',
  loiDocDuoc({ code: '42501', message: 'row-level security' }, 'lưu mục KPI').includes('lưu mục KPI'))
kiem('PGRST116 nói rõ là không có gì được lưu',
  /Không có gì được lưu/.test(loiDocDuoc({ code: 'PGRST116', message: 'JSON object requested' })))
kiem('trùng khoá nói đúng cách xử lý',
  /Tải lại trang/.test(loiDocDuoc({ code: '23505', message: 'duplicate key' })))
kiem('mã lạ thì giữ nguyên văn, không đoán bừa',
  loiDocDuoc({ code: '99999', message: 'connection reset' }) === 'connection reset')
kiem('không phải object cũng không vỡ', loiDocDuoc('hỏng mạng') === 'hỏng mạng')

// ---------------------------------------- có tệp thì ĐỪNG đoán bừa
//
// Câu thật anh gửi: "lên lịch tháng 12 dựa theo file đính kèm ở mục Timeline
// tổng thể dự kiến 2026". Bộ luật dính chữ "lên lịch" rồi trả về "Xếp lại
// lịch TOÀN BỘ việc chưa xong" — một việc khác hẳn, nói chắc nịch, mà cái
// tệp thì không ai đọc.
{
  const cauThat = 'lên lịch tháng 12 dựa theo file đính kèm ở mục Timeline tổng thể dự kiến 2026'
  const khongTep = docCau(cauThat, T2)
  kiem('KHÔNG tệp: vẫn hiểu là xếp lịch như cũ',
     khongTep.yDinh[0]?.loai === 'xep_lai_lich')

  const coTep = docCau(cauThat, T2, true)
  kiem('CÓ tệp: không nhận là xếp lại lịch nữa',
     coTep.yDinh[0]?.loai === 'khong_hieu', coTep.yDinh[0]?.loai)
  kiem('CÓ tệp: nói thẳng là chưa đọc được tệp',
     /CHƯA ĐƯỢC ĐỌC/.test(JSON.stringify(coTep)))
  kiem('CÓ tệp: mách rằng cần hàm agent',
     /hàm agent/.test(JSON.stringify(coTep)))
  kiem('CÓ tệp: tóm tắt không hứa hão',
     !/Xếp lại lịch/.test(coTep.tomTat), coTep.tomTat)
  kiem('CÓ tệp: câu nào cũng vậy, không riêng câu này',
     docCau('tạo 3 việc cho dự án A', T2, true).yDinh[0]?.loai === 'khong_hieu')
  kiem('CÓ tệp: không bao giờ trả về việc để ghi vào CSDL',
     docCau('xoá hết việc tuần này', T2, true).yDinh.every((y) => y.loai === 'khong_hieu'))
}


console.log(`\n===== ${pass} pass / ${fail} fail =====`)
if (fail) { console.log('\nLỗi:'); loi.forEach(l => console.log(' - ' + l)); process.exit(1) }

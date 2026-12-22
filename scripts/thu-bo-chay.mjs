#!/usr/bin/env node
/**
 * Thử kết nối bộ chạy việc đặt riêng (Railway hoặc máy chủ khác).
 *
 * Gửi đúng gói tin mà hàm lam-viec sẽ gửi, rồi nói thẳng: gọi tới được không,
 * trả về gì, app đọc được tiến trình và sản phẩm hay không.
 *
 *   BO_CHAY_URL=https://abc.up.railway.app/chay \
 *   BO_CHAY_KHOA=... npm run thu-bo-chay
 *
 * Không chạm vào CSDL, không tốn gì của Supabase. Chỉ gọi một lần.
 */
const diaChi = process.env.BO_CHAY_URL
const khoa = process.env.BO_CHAY_KHOA
const mien = process.env.TEN_MIEN || 'vi-du.com'

if (!diaChi) {
  console.error('Thiếu BO_CHAY_URL. Ví dụ:')
  console.error('  BO_CHAY_URL=https://abc.up.railway.app/chay npm run thu-bo-chay')
  process.exit(2)
}

let u
try { u = new URL(diaChi) } catch {
  console.error('BO_CHAY_URL không phải địa chỉ hợp lệ.'); process.exit(2)
}
if (u.protocol !== 'https:' && u.hostname !== 'localhost' && u.hostname !== '127.0.0.1') {
  console.error('BO_CHAY_URL phải là https (trừ localhost khi kiểm thử).')
  console.error('Hàm lam-viec sẽ từ chối địa chỉ này.')
  process.exit(2)
}

const goi = {
  viec_id: '00000000-0000-0000-0000-000000000000',
  ten_viec: 'Thử kết nối — không phải việc thật',
  chuan_ma: 'thu_ket_noi',
  ten_mien: mien,
  he_thong: 'Đây là lượt thử kết nối. Trả về một sản phẩm ngắn bất kỳ.',
  dau_vao: 'Trả lời ngắn để kiểm đường truyền.',
}

console.log(`→ POST ${diaChi}`)
console.log(`  khoá: ${khoa ? 'có, gửi ở header authorization' : 'KHÔNG đặt'}`)
console.log(`  gói tin: ${Object.keys(goi).join(', ')}`)
console.log('')

const batDau = Date.now()
const dau = { 'Content-Type': 'application/json' }
if (khoa) dau.authorization = `Bearer ${khoa}`

let r, chu
try {
  r = await fetch(diaChi, {
    method: 'POST', headers: dau, body: JSON.stringify(goi),
    signal: AbortSignal.timeout(180_000),
  })
  chu = await r.text()
} catch (e) {
  console.error(`✗ Không gọi tới được: ${e.message}`)
  console.error('  Kiểm lại địa chỉ, và xem máy chủ có đang chạy không.')
  process.exit(1)
}

const giay = Math.round((Date.now() - batDau) / 100) / 10
console.log(`← ${r.status} ${r.statusText}, ${giay}s, ${chu.length} ký tự`)

let than
try { than = JSON.parse(chu) } catch {
  console.error('✗ Không phải JSON. App sẽ báo lỗi. Máy chủ trả về:')
  console.error('  ' + chu.slice(0, 400))
  process.exit(1)
}

console.log(`  các trường trả về: ${Object.keys(than).join(', ')}`)
console.log('')

// Đọc đúng bằng chính bộ đọc mà hàm lam-viec dùng, chứ không đọc lại tay —
// nếu không thì script này xanh mà app vẫn hỏng.
const { docSanPham, docTienTrinh, docSoTai, docTon, docMoHinh } =
  await import('../supabase/functions/_shared/railway.ts').catch(() => ({}))

if (!docSanPham) {
  console.error('Không nạp được bộ đọc. Chạy: npm run thu-bo-chay (đã bundle sẵn).')
  process.exit(2)
}

const sp = docSanPham(than)
const buoc = docTienTrinh(than)

// Máy chủ báo lỗi bằng mã HTTP là một chuyện khác hẳn với việc nó trả 200 mà
// thiếu trường. Nói nhầm hai cái này là bắt người ta đi sửa sai chỗ.
if (!r.ok) {
  console.error(`✗ Máy chủ báo lỗi ${r.status}.`)
  console.error(`  Lời báo: ${sp.loi ?? sp.chu}`)
  console.error('  Đây là lỗi bên máy chủ, không phải hợp đồng dữ liệu.')
  process.exit(1)
}

if (sp.loi) {
  console.error(`✗ App KHÔNG đọc được sản phẩm: ${sp.loi}`)
  console.error('  Máy chủ cần trả về một trong các trường:')
  console.error('  san_pham / dau_ra / ket_qua / output / content / text / result')
  process.exit(1)
}

console.log(`✓ Sản phẩm đọc được: ${sp.chu.length} ký tự`)
console.log(`  "${sp.chu.slice(0, 120).replace(/\n/g, ' ')}${sp.chu.length > 120 ? '…' : ''}"`)
console.log(`✓ Mô hình: ${docMoHinh(than)}`)
console.log(`✓ Token: vào ${docTon(than).vao}, ra ${docTon(than).ra}`)
console.log(`✓ Số trang đã tải: ${docSoTai(than, buoc)}`)

if (!buoc.length) {
  console.log('')
  console.log('⚠ KHÔNG có tiến trình.')
  console.log('  App sẽ hiện: "Model không mở trang nào. Sản phẩm là suy đoán,')
  console.log('  chưa có bằng chứng từ website." Đó là đúng, không phải lỗi hiển thị.')
  console.log('  Muốn có tiến trình, máy chủ trả thêm mảng tien_trinh / steps / trace,')
  console.log('  mỗi phần tử có cong_cu (hoặc tool / name), và tuỳ ý: tham_so, tom_tat,')
  console.log('  hong, giay (hoặc ms).')
} else {
  console.log('')
  console.log(`✓ Tiến trình đọc được ${buoc.length} bước:`)
  for (const [i, b] of buoc.entries()) {
    console.log(`   ${i + 1}. ${b.cong_cu}${b.hong ? ' (HỎNG)' : ''} — ${b.tom_tat} · ${b.giay}s`)
  }
}

console.log('')
console.log('Nối được. Đặt hai secret này trên Supabase rồi deploy lại lam-viec:')
console.log(`  supabase secrets set BO_CHAY_URL=${diaChi}`)
if (khoa) console.log('  supabase secrets set BO_CHAY_KHOA=<khoá của bạn>')
console.log('  supabase functions deploy lam-viec')

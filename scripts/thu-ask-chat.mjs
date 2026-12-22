#!/usr/bin/env node
/**
 * Thử kết nối dịch vụ chat của công ty trên Railway.
 *
 *   ASK_CHAT_URL=https://....up.railway.app \
 *   ASK_CHAT_MAT_KHAU=... npm run thu-ask-chat
 *
 * Gọi đúng như hàm agent và lam-viec sẽ gọi, rồi nói thẳng: vào được không,
 * trả về gì, và quan trọng nhất — nó có hiểu được câu giao việc thành JSON
 * đúng khuôn hay không.
 *
 * Mật khẩu chỉ nằm trong biến môi trường của phiên này, không ghi ra đâu cả.
 */
import { goiAskChat, moiJSON, kiemGoc } from '../supabase/functions/_shared/askChat.ts'
import { LOI_HE_THONG, LUOC_DO_YDINH } from '../supabase/functions/_shared/yDinh.ts'
import { kiemYDinh } from '../src/lib/agent/yDinh'

const goc = process.env.ASK_CHAT_URL
const matKhau = process.env.ASK_CHAT_MAT_KHAU

if (!goc || !matKhau) {
  console.error('Thiếu ASK_CHAT_URL hoặc ASK_CHAT_MAT_KHAU. Ví dụ:')
  console.error('  ASK_CHAT_URL=https://....up.railway.app \\')
  console.error('  ASK_CHAT_MAT_KHAU=... npm run thu-ask-chat')
  process.exit(2)
}
const kiem = kiemGoc(goc)
if (kiem.loi) { console.error(`✗ ${kiem.loi}`); process.exit(2) }

console.log(`→ POST ${kiem.url}/api/chat`)
console.log('  header: x-app-password')
console.log('')

/* --------- 1. gọi thường, xem đường truyền và luồng SSE có ổn không ------- */
console.log('1) Gọi thử một câu đơn giản')
let t = Date.now()
try {
  const kq = await goiAskChat({ goc, matKhau }, [
    { role: 'user', content: 'Trả lời đúng hai chữ: "đã nối".' },
  ])
  console.log(`   ✓ ${Math.round((Date.now() - t) / 100) / 10}s, trả về ${kq.chu.length} ký tự`)
  console.log(`   ✓ trả lời: "${kq.chu.trim().slice(0, 80)}"`)
  console.log(`   ✓ trạng thái nhận được: ${kq.trang_thai.map(s => s.trang_thai).join(' → ')}`)
  if (kq.biCat) console.log('   ⚠ dịch vụ báo câu trả lời bị cắt vì quá dài')
} catch (e) {
  console.error(`   ✗ ${e.message}`)
  process.exit(1)
}

/* ------- 2. phần quan trọng: hiểu câu giao việc thành JSON đúng khuôn ----- */
console.log('')
console.log('2) Hiểu câu tiếng Việt thành ý định (đây là việc app cần nhất)')
const homNay = new Date().toISOString().slice(0, 10)
const CAU = [
  'viết 3 bài cho dự án A trước thứ 6',
  'cho AI chạy việc audit technical onsite trên vi-du.com',
  'tôi xin nghỉ thứ 5',
]
let dat = 0
for (const cau of CAU) {
  const doi =
    LOI_HE_THONG +
    '\n\nTRẢ LỜI BẰNG ĐÚNG MỘT KHỐI JSON, không viết gì trước hay sau nó, ' +
    'không bọc trong dấu nháy ba. Khuôn:\n' + JSON.stringify(LUOC_DO_YDINH)
  try {
    const kq = await goiAskChat({ goc, matKhau }, [
      { role: 'user', content: `${doi}\n\nHôm nay là ${homNay}.\nCâu của người dùng: ${cau}` },
    ])
    const tho = moiJSON(kq.chu)
    const y = kiemYDinh(Array.isArray(tho.y_dinh) ? tho.y_dinh : [])
    const loai = y.map(x => x.loai).join(', ') || '(rỗng)'
    const ok = y.length > 0 && !y.every(x => x.loai === 'khong_hieu')
    console.log(`   ${ok ? '✓' : '✗'} "${cau}"`)
    console.log(`       → ${loai}${tho.tom_tat ? ` · "${String(tho.tom_tat).slice(0, 70)}"` : ''}`)
    if (ok) dat++
  } catch (e) {
    const m = e.message === 'KHONG_KHOP_LUOC_DO'
      ? 'trả lời không phải JSON đúng khuôn' : e.message
    console.log(`   ✗ "${cau}" → ${m}`)
  }
}

console.log('')
console.log(`Hiểu đúng ${dat}/${CAU.length} câu.`)
if (dat === CAU.length) {
  console.log('')
  console.log('Nối được cho phần hiểu câu. Đặt secret rồi deploy:')
  console.log(`  supabase secrets set ASK_CHAT_URL=${kiem.url}`)
  console.log('  supabase secrets set ASK_CHAT_MAT_KHAU=<mật khẩu>')
  console.log('  supabase functions deploy agent')
} else {
  console.log('Dịch vụ vào được nhưng chưa hiểu câu đúng khuôn JSON.')
  console.log('App sẽ tự lui về bộ luật, nên chat vẫn chạy — chỉ là hiểu kém hơn.')
}

console.log('')
console.log('LƯU Ý: dịch vụ này KHÔNG gọi công cụ, nên nó không tự mở được website.')
console.log('Bước audit đòi trích bằng chứng sẽ bị app từ chối chứ không để model bịa.')
console.log('Muốn chạy audit thì cần OPENAI_API_KEY/ANTHROPIC_API_KEY, hoặc một bộ')
console.log('chạy có công cụ (BO_CHAY_URL).')

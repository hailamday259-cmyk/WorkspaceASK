/**
 * Kiểm phần dịch lỗi gọi hàm agent.
 *
 * Bản cũ lỗi gì cũng ghi "chưa cấu hình khoá API". Người đọc đi chèn khoá,
 * chèn xong vẫn y nguyên, vì bệnh thật là hàm chưa deploy.
 */
import { viCo } from '../agent/viCo'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

la('404 thì mách deploy', /deploy/.test(viCo(new Error('Function not found'))))
la('404 nêu đúng lệnh', /functions deploy agent/.test(viCo(new Error('404'))))
la('mất mạng thì nói mạng', /mất mạng|CORS/.test(viCo(new TypeError('Failed to fetch'))))
la('mất mạng KHÔNG đổ cho khoá', !/chèn khoá/.test(viCo(new TypeError('Failed to fetch'))))
la('401 thì bảo đăng nhập lại', /đăng nhập|Đăng xuất/.test(viCo(new Error('401 Unauthorized'))))
la('429 thì nói hết hạn mức', /hạn mức/.test(viCo(new Error('429 rate limit'))))
la('503 chưa cấu hình mới nhắc chèn khoá', /chèn khoá/.test(viCo(new Error('chua_cau_hinh'))))
la('lỗi lạ thì đọc nguyên văn', viCo(new Error('xyz lạ hoắc')).includes('xyz lạ hoắc'))
la('MỌI lỗi đều nói rõ vẫn đọc bằng luật',
   ['404', 'Failed to fetch', '401', '429', 'chua_cau_hinh', 'lạ']
     .every((m) => /bộ luật/.test(viCo(new Error(m)))))
la('không ném khi nhận thứ không phải Error', typeof viCo({ a: 1 }) === 'string')
la('không ném khi nhận null', typeof viCo(null) === 'string')

// --- lỗi anh gặp thật trên Supabase ---
const thatSu = 'Failed to send a request to the Edge Function'
la('bắt đúng lỗi "Failed to send a request"', /deploy/.test(viCo(new Error(thatSu))))
la('nêu thẳng lệnh deploy', /functions deploy agent/.test(viCo(new Error(thatSu))))
la('KHÔNG in nguyên câu tiếng Anh ra cho người dùng',
   !viCo(new Error(thatSu)).includes('Failed to send'))

console.log(`vì cớ: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

/**
 * Kiểm phần xếp loại lỗi của nhà cung cấp model.
 *
 * Bản cũ trả đúng một câu "Thử lại sau" cho MỌI lỗi. Khoá sai thì thử đến sang
 * năm cũng vẫn sai, mà không ai nói cho người dùng biết.
 */
import { xepLoaiBenh } from '../../../supabase/functions/_shared/benhNhaCungCap.ts'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const b = (m: string) => xepLoaiBenh(m, 'openai')

la('401 nói là khoá bị từ chối', /từ chối khoá API/.test(b('OpenAI trả 401: ...').cau))
la('401 giữ đúng mã', b('401').ma === 401)
la('chữ "Incorrect API key" cũng bắt được', /khoá API/.test(b('Incorrect API key provided').cau))
la('401 mách deploy lại', /deploy lại/.test(b('401').cau))

la('403 nói là không được dùng model', /không cho dùng model/.test(b('403 forbidden').cau))
la('403 mách đổi model', /OPENAI_MODEL/.test(b('403').cau))

la('429 nói hết hạn mức', /hết hạn mức/.test(b('429 rate limit').cau))
la('insufficient_quota cũng bắt được', /hạn mức|nạp tiền/.test(b('insufficient_quota').cau))
la('429 mách kiểm số dư', /số dư/.test(b('429').cau))

la('404 nói model không có', /không có model/.test(b('404 model_not_found').cau))
la('"does not exist" cũng bắt được', /không có model/.test(b('The model does not exist').cau))

la('500 nói nhà cung cấp lỗi', /đang lỗi|quá chậm/.test(b('503 bad gateway').cau))
la('timeout cũng vào nhóm đó', /quá chậm/.test(b('request timed out').cau))

la('lỗi lạ thì vẫn có câu chung', b('abc xyz').cau.length > 10)
la('lỗi lạ giữ mã 502', b('abc xyz').ma === 502)

// an toàn: không được tuồn chữ của nhà cung cấp ra ngoài
const bimat = 'Incorrect API key provided: sk-proj-ABC123SECRET. Check your key.'
la('KHÔNG tuồn nguyên văn lỗi ra client', !b(bimat).cau.includes('sk-proj-ABC123SECRET'))
la('KHÔNG tuồn bất cứ mẩu nào của khoá', !/ABC123/.test(b(bimat).cau))

la('gọi tên đúng nhà cung cấp', xepLoaiBenh('401', 'claude').cau.startsWith('Claude'))
la('dịch vụ chat cũng có tên riêng',
   xepLoaiBenh('401', 'ask_chat').cau.startsWith('dịch vụ chat'))
la('MỌI bệnh đều nói việc cần làm, không bỏ lửng',
   ['401', '403', '429', '404'].every((m) => /Đặt lại|Kiểm|Vào trang|Đổi/.test(b(m).cau)))

console.log(`bệnh nhà cung cấp: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

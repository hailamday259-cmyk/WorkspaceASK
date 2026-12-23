/**
 * Kiểm rằng trần độ dài câu ở hàm agent KHÔNG nhỏ hơn mức tệp đính kèm có
 * thể sinh ra.
 *
 * Đây là bài học từ một lỗi thật: trần để 2000 ký tự ở supabase/functions,
 * còn tepDinhKem.ts cắt nội dung tệp ở 60.000 rồi ghép vào câu. Hai số nằm ở
 * hai tệp, không ai đặt cạnh nhau, nên đính kèm bất kỳ tệp thật nào cũng ăn
 * lỗi 400 — mà câu báo lỗi lại nói về "câu dài", không nhắc gì tới tệp.
 *
 * Bộ kiểm này đọc THẲNG hai tệp nguồn, nên sửa một bên mà quên bên kia là
 * hỏng ngay.
 */
import { readFileSync } from 'node:fs'
import { GIOI_HAN_CHU } from '../tepDinhKem'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const nguon = readFileSync('supabase/functions/_shared/gioiHan.ts', 'utf8')
const khop = /export const GIOI_HAN_CAU = ([\d_]+)/.exec(nguon)
la('đọc được GIOI_HAN_CAU từ tệp nguồn', khop !== null)

const tran = Number((khop?.[1] ?? '0').replace(/_/g, ''))
la('trần câu LỚN HƠN mức tệp đính kèm sinh ra',
   tran > GIOI_HAN_CHU, `trần ${tran} vs tệp ${GIOI_HAN_CHU}`)
la('còn dư ít nhất 10.000 ký tự cho bối cảnh và câu hỏi',
   tran - GIOI_HAN_CHU >= 10_000, `dư ${tran - GIOI_HAN_CHU}`)
la('trần KHÔNG còn là 2000 như bản cũ', tran !== 2000)

// Hàm agent phải dùng hằng số chung, đừng chép số vào thân hàm.
const ham = readFileSync('supabase/functions/agent/index.ts', 'utf8')
la('hàm agent nhập hằng số chung', /import \{ GIOI_HAN_CAU \}/.test(ham))
la('hàm agent KHÔNG còn số 2000 viết cứng', !/cau\.length > 2000/.test(ham))
la('câu báo lỗi mách đính kèm tệp', /đính kèm/.test(ham))

console.log(`\ntrần độ dài câu: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

/**
 * Lỗi của Supabase phải đọc được.
 *
 * Người dùng từng thấy đúng dòng "Không tải được dữ liệu / [object Object]":
 * String(e) trên lỗi PostgREST ra như vậy, vì nó là object thường chứ không
 * phải Error. Nhìn câu đó thì không ai biết hỏng ở đâu mà sửa.
 */
import { doiLoi } from '../../hooks/useQuery'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}

const pg = { message: 'relation "public.khach_hang" does not exist',
             details: null, hint: null, code: '42P01' }

la('KHÔNG bao giờ ra [object Object]', !doiLoi(pg).includes('[object Object]'), doiLoi(pg))
la('giữ nguyên câu lỗi của CSDL', doiLoi(pg).includes('khach_hang'))
la('kèm mã lỗi để tra được', doiLoi(pg).includes('42P01'), doiLoi(pg))
la('Error thường vẫn lấy message', doiLoi(new Error('mạng hỏng')) === 'mạng hỏng')
la('ghép cả details và hint khi có',
   doiLoi({ message: 'a', details: 'b', hint: 'c' }) === 'a — b — c',
   doiLoi({ message: 'a', details: 'b', hint: 'c' }))
la('bỏ qua details rỗng', doiLoi({ message: 'a', details: '  ' }) === 'a')
la('object lạ không có message thì in ra JSON, không phải [object Object]',
   doiLoi({ status: 500 }) === '{"status":500}', doiLoi({ status: 500 }))
la('chuỗi thường giữ nguyên', doiLoi('hỏng rồi') === 'hỏng rồi')
la('null không làm vỡ', doiLoi(null) === 'null')
// Object vòng tròn: JSON.stringify ném lỗi, không được để nó văng ra ngoài.
const vong: Record<string, unknown> = {}; vong.tu = vong
la('object vòng tròn không ném lỗi', typeof doiLoi(vong) === 'string')

console.log(`đổi lỗi: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

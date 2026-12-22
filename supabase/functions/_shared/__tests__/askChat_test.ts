/**
 * Kiểm bộ nối dịch vụ chat trên Railway.
 *
 * Phần tách luồng SSE kiểm bằng chuỗi, không cần mạng. Phần gọi thật kiểm bằng
 * một máy chủ giả dựng tại chỗ, nói đúng giọng của dịch vụ thật — kể cả các
 * kiểu hỏng: sai mật khẩu, đứt giữa chừng, báo error, trả rỗng.
 */
import {
  canCongCu, docKhoiSSE, gopKhoi, goiAskChat, ketCuoc, kiemGoc, moiJSON,
  tachKhoiSSE,
  type KetQuaChat,
} from '../askChat.ts'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const moi = (): KetQuaChat => ({ chu: '', trang_thai: [], biCat: false })

/* ------------------------------- địa chỉ ------------------------------- */
{
  const ok = kiemGoc('https://abc.up.railway.app/')
  la('bỏ dấu gạch cuối để ghép /api/chat', 'url' in ok && ok.url === 'https://abc.up.railway.app',
     JSON.stringify(ok))
  la('chặn http ra ngoài', 'loi' in kiemGoc('http://abc.up.railway.app'))
  la('cho localhost khi kiểm thử', 'url' in kiemGoc('http://localhost:7100'))
  la('chặn mạng nội bộ', 'loi' in kiemGoc('https://10.0.0.5'))
  la('chặn giao thức lạ', 'loi' in kiemGoc('file:///etc/passwd'))
}

/* ------------------------------ tách luồng ------------------------------ */
{
  const { khoi, con } = tachKhoiSSE('event: a\ndata: {}\n\nevent: b\ndata: {}\n\nevent: c\ndata: ')
  la('tách đúng số khối trọn vẹn', khoi.length === 2, String(khoi.length))
  la('giữ lại mẩu chưa trọn', con.startsWith('event: c'), con)
}
{
  const { khoi, con } = tachKhoiSSE('chưa có gì trọn')
  la('không có khối nào thì trả rỗng', khoi.length === 0 && con === 'chưa có gì trọn')
}

/* ------------------------------- đọc khối ------------------------------- */
{
  const d = docKhoiSSE('event: delta\ndata: {"text":"xin chào"}')
  la('đọc được khối delta', d?.ten === 'delta')
  la('đọc được dữ liệu', (d?.du_lieu as { text: string })?.text === 'xin chào')
}
{
  la('khối không có event thì bỏ', docKhoiSSE('data: {"a":1}') === null)
  la('khối không có data thì bỏ', docKhoiSSE('event: ping') === null)
  la('data không phải JSON thì bỏ', docKhoiSSE('event: a\ndata: {hỏng') === null)
  la('dòng giữ nhịp không làm vỡ luồng', docKhoiSSE(': keep-alive') === null)
  la('khối rỗng thì bỏ', docKhoiSSE('') === null)
}
{
  // Dịch vụ có thể viết "event:a" không khoảng trắng.
  const d = docKhoiSSE('event:delta\ndata:{"text":"x"}')
  la('chịu được thiếu khoảng trắng sau dấu hai chấm', d?.ten === 'delta', JSON.stringify(d))
}

/* -------------------------------- gộp ---------------------------------- */
{
  const k = gopKhoi([
    'event: received\ndata: {"state":"received"}',
    'event: delta\ndata: {"text":"Chào "}',
    'event: delta\ndata: {"text":"anh."}',
    'event: done\ndata: {"state":"done"}',
  ], moi())
  la('ghép đúng các mẩu chữ', k.chu === 'Chào anh.', k.chu)
  la('giữ đủ trạng thái', k.trang_thai.length === 2, String(k.trang_thai.length))
  la('biết là đã xong', ketCuoc(k).xong === true)
  la('không có lỗi', ketCuoc(k).loi === null)
}
{
  const k = gopKhoi(['event: error\ndata: {"state":"error","message":"hết hạn mức"}'], moi())
  la('đọc được lỗi dịch vụ báo', ketCuoc(k).loi === 'hết hạn mức', String(ketCuoc(k).loi))
}
{
  const k = gopKhoi(['event: error\ndata: {"state":"error"}'], moi())
  la('lỗi không kèm lời nhắn vẫn thành lỗi', ketCuoc(k).loi !== null)
}
{
  const k = gopKhoi(['event: writing\ndata: {"state":"writing","truncated":true}'], moi())
  la('nhận cờ bị cắt vì quá dài', k.biCat === true)
}
{
  const k = gopKhoi(['event: delta\ndata: {"text":123}'], moi())
  la('delta không phải chữ thì bỏ, không nối số vào câu', k.chu === '', k.chu)
}
{
  // Dịch vụ không gửi trường state thì lấy luôn tên sự kiện.
  const k = gopKhoi(['event: thinking\ndata: {}'], moi())
  la('thiếu state thì lấy tên sự kiện', k.trang_thai[0]?.trang_thai === 'thinking')
}

/* ---------------------- gọi thật qua máy chủ giả ------------------------ */
const MK = 'mat-khau-thu'
function dungMayChuGia(cong: number) {
  const sse = (khoi: string[]) =>
    new Response(khoi.join('\n\n') + '\n\n', {
      headers: { 'content-type': 'text/event-stream' },
    })
  return Deno.serve({ port: cong, onListen: () => {} }, async (q) => {
    if (q.headers.get('x-app-password') !== MK) {
      return new Response(JSON.stringify({ error: 'Sai mật khẩu' }), {
        status: 401, headers: { 'content-type': 'application/json' },
      })
    }
    const u = new URL(q.url)
    if (u.pathname !== '/api/chat') return new Response('không có', { status: 404 })
    const { messages } = await q.json() as { messages: { content: string }[] }
    const cau = messages[messages.length - 1]?.content ?? ''

    if (cau.includes('DUT')) {
      // Đứt giữa chừng: có delta nhưng không bao giờ báo done.
      return sse(['event: received\ndata: {"state":"received"}',
                  'event: delta\ndata: {"text":"đang viết dở"}'])
    }
    if (cau.includes('LOI')) {
      return sse(['event: received\ndata: {"state":"received"}',
                  'event: error\ndata: {"state":"error","message":"hết hạn mức OpenAI"}'])
    }
    if (cau.includes('RONG')) {
      return sse(['event: done\ndata: {"state":"done"}'])
    }
    if (cau.includes('KHONG_SSE')) {
      return new Response('<html>Application failed to respond</html>', { status: 200 })
    }
    return sse([
      'event: received\ndata: {"state":"received"}',
      'event: thinking\ndata: {"state":"thinking"}',
      ': keep-alive',
      'event: delta\ndata: {"text":"Một "}',
      'event: delta\ndata: {"text":"cộng một bằng hai."}',
      'event: done\ndata: {"state":"done"}',
    ])
  })
}

const may = dungMayChuGia(7101)
const goc = 'http://localhost:7101'
const hoi = (c: string) => [{ role: 'user', content: c }]

try {
  const k = await goiAskChat({ goc, matKhau: MK }, hoi('1+1?'))
  la('gọi thật: ghép đúng câu trả lời', k.chu === 'Một cộng một bằng hai.', k.chu)
  la('gọi thật: có đủ trạng thái', k.trang_thai.length === 3, String(k.trang_thai.length))
} catch (e) { la('gọi thật chạy được', false, String(e)) }

for (const [ten, cau, mong] of [
  ['sai mật khẩu nói đúng lý do', 'x', 'Sai mật khẩu'],
  ['đứt giữa chừng thì báo đứt', 'DUT', 'giữa chừng'],
  ['dịch vụ báo error thì ném lỗi đó', 'LOI', 'hết hạn mức'],
  ['trả rỗng thì báo không có chữ nào', 'RONG', 'không trả về chữ'],
  ['trả HTML thay vì SSE thì không im lặng', 'KHONG_SSE', ''],
] as [string, string, string][]) {
  try {
    await goiAskChat({ goc, matKhau: cau === 'x' ? 'sai' : MK }, hoi(cau))
    la(ten, false, 'đáng lẽ phải ném lỗi')
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e)
    la(ten, mong === '' || m.includes(mong), m)
  }
}

await may.shutdown()

/* --------------------- moi JSON ra khỏi câu trả lời --------------------- */
{
  const g = (c: string) => { try { return moiJSON(c) } catch { return 'NEM' } }
  la('JSON thuần', JSON.stringify(g('{"a":1}')) === '{"a":1}')
  la('bọc trong dấu nháy ba', JSON.stringify(g('```json\n{"a":1}\n```')) === '{"a":1}')
  la('nháy ba không ghi json', JSON.stringify(g('```\n{"a":1}\n```')) === '{"a":1}')
  la('có lời dẫn trước và sau',
     JSON.stringify(g('Đây là kết quả:\n{"a":1}\nMong anh duyệt.')) === '{"a":1}')
  la('JSON lồng nhau vẫn lấy đủ',
     JSON.stringify(g('x {"a":{"b":[1,2]}} y')) === '{"a":{"b":[1,2]}}')
  la('không có JSON thì ném', g('model nói chuyện phiếm') === 'NEM')
  la('ngoặc mở mà không đóng thì ném', g('{"a":1') === 'NEM')
  la('chuỗi rỗng thì ném', g('') === 'NEM')
  la('chỉ có mảng thì ném, vì khuôn là object', g('[1,2,3]') === 'NEM')
}

/* ------------------- bước nào bắt buộc phải có công cụ ------------------ */
{
  const that = 'BẰNG CHỨNG [8]: cột Bằng chứng chỉ được trích nguyên văn dữ liệu ' +
    'công cụ đã trả TRONG LƯỢT NÀY (mã HTTP, đoạn HTML, số đo, URL).'
  la('bước audit bắt trích dữ liệu công cụ → cần công cụ', canCongCu(that))
  la('nhắc mã HTTP → cần công cụ', canCongCu('ghi lại mã HTTP của từng URL'))
  la('nhắc robots.txt → cần công cụ', canCongCu('kiểm robots.txt'))
  la('nhắc sitemap → cần công cụ', canCongCu('đối chiếu Sitemap.xml'))
  la('không phân biệt hoa thường', canCongCu('BẰNG CHỨNG phải trích nguyên văn'))
}
{
  const plan = 'Viết plan SEO tổng thể: mục tiêu từng quý, nhân sự, ngân sách. ' +
    'Không có số liệu thì ghi «chưa có dữ liệu».'
  la('bước viết plan bằng chữ nghĩa → không cần công cụ', canCongCu(plan) === false, plan)
  la('chuỗi rỗng → không cần công cụ', canCongCu('') === false)
}

console.log(`chat Railway: ${dau} đậu, ${hong} hỏng`)
if (hong) Deno.exit(1)

/**
 * Kiểm màn nối AI.
 *
 * Chỗ nguy nhất: khoá API. Lưu nó vào CSDL thì AI CÓ CHẠY, nên nhìn như làm
 * đúng — nhưng bảng nào trình duyệt đọc được thì khoá cũng theo về máy từng
 * người. Nên ở đây khoá chỉ đi vào một chuỗi lệnh để dán, và khi hiện lên màn
 * hình thì phải bị che.
 */
import { cheKhoa, lenhDatSecret, soatNoi, soatUrl, TRONG } from '../noiAI'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++; console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const co = (t: Partial<typeof TRONG>) => ({ ...TRONG, ...t })

// ------------------------------------------------------------- che khoá
la('khoá rỗng thì che ra rỗng', cheKhoa('') === '')
la('khoá ngắn bị che sạch', cheKhoa('abc') === '•••')
la('khoá ngắn KHÔNG lộ ký tự nào', !/[a-z]/.test(cheKhoa('abcdef')))
{
  const k = 'sk-ant-api03-KHOA-GIA-CHI-DE-KIEM-1234'
  const c = cheKhoa(k)
  la('khoá dài: còn đầu để nhận ra', c.startsWith('sk-ant-'))
  la('khoá dài: còn đuôi để đối chiếu', c.endsWith('1234'))
  la('khoá dài: KHÔNG lộ ruột', !c.includes('KHOA-GIA-CHI-DE-KIEM'))
  la('khoá dài: ngắn hơn khoá thật', c.length < k.length)
}

// --------------------------------------------------------------- địa chỉ
la('để trống thì không bắt lỗi', soatUrl('') === null)
la('https thì được', soatUrl('https://vi-du.up.railway.app') === null)
la('http bị chặn, nói rõ vì sao', /chữ trần/.test(soatUrl('http://vi-du.com') ?? ''))
la('localhost vẫn cho, để thử máy', soatUrl('http://localhost:3000') === null)
la('chữ bừa thì báo không hợp lệ', /hợp lệ/.test(soatUrl('abc xyz') ?? ''))
for (const n of ['10.0.0.5', '192.168.1.9', '172.16.0.1', '127.0.0.1', '169.254.1.1'])
  la(`chặn địa chỉ nội bộ ${n}`, soatUrl(`https://${n}/x`) !== null, n)
la('nói rõ vì sao chặn nội bộ',
   /máy Supabase/.test(soatUrl('https://10.0.0.5/x') ?? ''))

// ----------------------------------------------------------------- soát
la('Claude thiếu khoá thì bắt', soatNoi(co({ nha: 'claude' })).some((l) => l.truong === 'khoa'))
la('khoá Claude sai dạng thì nhắc',
   /sk-ant-/.test(soatNoi(co({ nha: 'claude', khoa: 'sk-proj-abc' }))[0]?.cau ?? ''))
la('khoá Claude đúng dạng thì qua',
   soatNoi(co({ nha: 'claude', khoa: 'sk-ant-api03-abc' })).length === 0)
la('OpenAI khoá sk- thì qua', soatNoi(co({ nha: 'openai', khoa: 'sk-proj-abc' })).length === 0)
la('dịch vụ công ty KHÔNG đòi khoá API',
   !soatNoi(co({ nha: 'ask_chat', chatUrl: 'https://a.railway.app', chatMatKhau: 'x' }))
     .some((l) => l.truong === 'khoa'))
la('dịch vụ công ty đòi địa chỉ',
   soatNoi(co({ nha: 'ask_chat', chatMatKhau: 'x' })).some((l) => l.truong === 'chatUrl'))
la('dịch vụ công ty đòi mật khẩu',
   soatNoi(co({ nha: 'ask_chat', chatUrl: 'https://a.railway.app' }))
     .some((l) => l.truong === 'chatMatKhau'))
la('bộ chạy http cũng bị chặn',
   soatNoi(co({ nha: 'openai', khoa: 'sk-a', boChayUrl: 'http://x.com' }))
     .some((l) => l.truong === 'boChayUrl'))

// ------------------------------------------------------------- dựng lệnh
{
  const c = co({ nha: 'claude', khoa: 'sk-ant-api03-KHOA-GIA-CHI-DE-KIEM-9999' })
  const hien = lenhDatSecret(c).join('\n')
  const that = lenhDatSecret(c, true).join('\n')
  la('lệnh hiện lên màn KHÔNG có khoá thật', !hien.includes('KHOA-GIA-CHI-DE-KIEM'))
  la('lệnh hiện lên màn có khoá đã che', hien.includes('•'))
  la('lệnh để dán thì có khoá thật', that.includes('sk-ant-api03-KHOA-GIA-CHI-DE-KIEM-9999'))
  la('đặt đúng tên biến của Claude', that.includes('ANTHROPIC_API_KEY='))
  la('KHÔNG đặt nhầm biến OpenAI', !that.includes('OPENAI_API_KEY'))
  la('có khai nhà cung cấp', that.includes('NHA_CUNG_CAP=claude'))
  la('kết bằng lệnh deploy, không thì đặt xong vẫn chưa chạy',
     lenhDatSecret(c, true).at(-1) === 'npx supabase functions deploy agent')
}
{
  const that = lenhDatSecret(
    co({ nha: 'ask_chat', chatUrl: 'https://a.railway.app', chatMatKhau: 'bimat' }), true,
  ).join('\n')
  la('dịch vụ công ty: đặt địa chỉ', that.includes('ASK_CHAT_URL=https://a.railway.app'))
  la('dịch vụ công ty: đặt mật khẩu', that.includes('ASK_CHAT_MAT_KHAU=bimat'))
  la('dịch vụ công ty: KHÔNG đặt khoá Claude', !that.includes('ANTHROPIC'))
}
la('chưa nhập gì thì vẫn không dựng lệnh khoá rỗng',
   !lenhDatSecret(TRONG, true).some((d) => /KEY=$/.test(d)))
la('bộ chạy có thì mới đặt',
   lenhDatSecret(co({ boChayUrl: 'https://b.com' }), true).some((d) => d.includes('BO_CHAY_URL=')))
la('bộ chạy không có thì không đặt',
   !lenhDatSecret(TRONG, true).some((d) => d.includes('BO_CHAY_URL')))

console.log(`nối AI: ${dau} đậu, ${hong} hỏng`)
if (hong) process.exit(1)

import { kiemUrl, thuocMien } from '../web.ts'

let dau = 0, hong = 0
const la = (ten: string, that: boolean, ct = '') => {
  if (that) { dau++; return }
  hong++
  console.error(`HỎNG: ${ten}${ct ? ' — ' + ct : ''}`)
}
const chan = (u: string, mien = 'example.com') => 'loi' in kiemUrl(u, mien)
const cho = (u: string, mien = 'example.com') => 'url' in kiemUrl(u, mien)

// --- thuộc miền ---
la('chính nó', thuocMien('example.com', 'example.com'))
la('www', thuocMien('www.example.com', 'example.com'))
la('miền con', thuocMien('blog.example.com', 'example.com'))
la('miền khai có www vẫn khớp', thuocMien('example.com', 'www.example.com'))
la('dấu chấm cuối', thuocMien('example.com.', 'example.com'))
la('KHÔNG khớp notexample.com', !thuocMien('notexample.com', 'example.com'))
la('KHÔNG khớp example.com.evil.net', !thuocMien('example.com.evil.net', 'example.com'))
la('KHÔNG khớp evilexample.com', !thuocMien('evilexample.com', 'example.com'))

// --- chặn địa chỉ nội bộ: đây là chỗ sai là mất máy chủ ---
for (const u of [
  'http://169.254.169.254/latest/meta-data/',
  'http://localhost:8000/',
  'http://127.0.0.1/',
  'http://127.1.2.3/',
  'http://10.0.0.5/',
  'http://192.168.1.1/',
  'http://172.16.0.1/',
  'http://172.31.255.255/',
  'http://0.0.0.0/',
  'http://[::1]/',
  'http://[fd00::1]/',
]) la(`chặn ${u}`, chan(u))

// 172.32 KHÔNG nằm trong dải riêng — chặn nhầm cũng là lỗi, nhưng ở đây vẫn bị
// chặn vì khác tên miền, nên kiểm bằng chính miền đó.
la('172.32.0.1 không thuộc dải riêng', !('loi' in kiemUrl('http://172.32.0.1/', '172.32.0.1')
  && (kiemUrl('http://172.32.0.1/', '172.32.0.1') as { loi: string }).loi.includes('nội bộ')))

// --- giao thức ---
for (const u of ['file:///etc/passwd', 'ftp://example.com/', 'gopher://example.com/'])
  la(`chặn ${u.split(':')[0]}:`, chan(u))
la('chặn URL rác', chan('không phải url'))

// --- ngoài miền ---
la('chặn miền khác', chan('https://evil.net/'))
la('chặn miền khác dù có tên miền trong đường dẫn', chan('https://evil.net/example.com'))
la('cho trong miền', cho('https://example.com/robots.txt'))
la('cho miền con', cho('https://blog.example.com/a'))
la('cho http trong miền', cho('http://example.com/'))

console.log(`rào tải trang: ${dau} đậu, ${hong} hỏng`)
if (hong) Deno.exit(1)

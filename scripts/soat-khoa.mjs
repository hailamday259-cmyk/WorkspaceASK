// Soát xem có khoá API nào lọt vào repo không.
// Chạy trước khi commit: npm run soat-khoa
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// Các mẫu khoá thật của từng nhà cung cấp. Cố tình ghép chuỗi để chính file
// này không khớp với mẫu của chính nó.
const MAU = [
  { ten: 'OpenAI',    re: new RegExp('sk-' + 'proj-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}') },
  { ten: 'Anthropic', re: new RegExp('sk-' + 'ant-[A-Za-z0-9_-]{20,}') },
  // Khoá Supabase cũ (anon lẫn service_role) là JWT. Bắt đúng dạng JWT, không
  // bắt chữ "service_role" trong câu văn — .env.example có cảnh báo chứa chữ đó.
  { ten: 'Supabase cũ (JWT)', re: /eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/ },
  // Khoá Supabase mới. sb_publishable_ thì công khai được nên không bắt;
  // sb_secret_ bỏ qua toàn bộ RLS nên lọt vào git là hỏng.
  { ten: 'Supabase secret', re: new RegExp('sb_' + 'secret_[A-Za-z0-9_-]{10,}') },
]

// Email người thật nằm cứng trong mã nguồn cũng là rò rỉ: ai đọc được repo là
// đọc được địa chỉ của anh em trong công ty. Bản mẫu từ MagicPath từng có 5 cái
// như vậy trong màn "Máy agent". Dữ liệu người dùng phải lấy từ CSDL, không
// viết thẳng vào mã. Các hộp thư dùng để thử (@ask.vn, @vi-du.vn, @example.*,
// no-reply) thì bỏ qua — vi-du.vn là tên miền ví dụ của chính repo này, dùng
// khi dọn email thật khỏi lịch sử git.
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
// Bộ kiểm cần một chuỗi ĐÚNG DẠNG khoá, không thì không kiểm được phần soát
// dạng khoá. Nên cho phép đúng một dấu: khoá nào mang chữ này thì bỏ qua.
// KHÔNG nới mẫu nhận khoá, và không tách chuỗi ra để lách — khoá thật sinh
// ngẫu nhiên, không đời nào chứa đúng mấy chữ này, nên dấu này không giấu
// nổi khoá thật.
const DAU_KHOA_GIA = 'KHOA-GIA-CHI-DE-KIEM'

const EMAIL_BO_QUA = /@(ask\.vn|ask\.local|vi-du\.vn|example\.(com|org|net)|localhost)$|^(no-?reply|demo|test)@/i
const CHO_PHEP_EMAIL = new Set(['scripts/soat-khoa.mjs', '.env.example'])

function soatEmail(f, t) {
  if (!/^(src|supabase)\/.*\.(ts|tsx|sql)$/.test(f) || CHO_PHEP_EMAIL.has(f)) return []
  const thay = new Set()
  for (const e of t.match(EMAIL) ?? []) if (!EMAIL_BO_QUA.test(e)) thay.add(e)
  return [...thay].map((e) => `${f}: email người thật trong mã nguồn — ${e}`)
}

// git ls-files chỉ liệt kê tệp ĐÃ THEO DÕI, nên một tệp mới lọt qua đúng lần
// commit sinh ra nó: lần chạy trước commit không thấy, lần sau thì đã đẩy rồi.
// Thêm cả tệp chưa theo dõi (-o) và bỏ tệp bị .gitignore (--exclude-standard),
// để cổng kiểm soát đúng thứ sắp được commit.
const files = execSync('git ls-files --cached --others --exclude-standard',
  { encoding: 'utf8' }).split('\n').filter(Boolean)
const bo = []
for (const f of files) {
  if (f === 'scripts/soat-khoa.mjs') continue
  let t
  // Tệp chưa theo dõi thì không có trong index: `git show :f` hỏng, phải đọc
  // thẳng từ đĩa. Bỏ qua lặng lẽ như trước là tệp mới lại thoát khỏi cổng kiểm.
  try {
    t = execSync(`git show :${JSON.stringify(f)}`,
      // stdio 'pipe' cho stderr: không có trong index là chuyện thường với tệp
      // mới, đừng đổ "fatal:" ra màn hình rồi làm người đọc tưởng hỏng.
      { encoding: 'utf8', maxBuffer: 2e7, stdio: ['ignore', 'pipe', 'pipe'] })
  }
  catch {
    try { t = readFileSync(f, 'utf8') } catch { continue }
  }
  for (const m of MAU) {
    // Lấy MỌI chỗ khớp: chỉ bỏ qua khi tất cả đều mang dấu khoá giả. Một tệp
    // vừa có khoá giả vừa có khoá thật thì vẫn phải chặn.
    const thay = t.match(new RegExp(m.re.source, 'g'))
    if (!thay) continue
    if (thay.every((x) => x.includes(DAU_KHOA_GIA))) continue
    bo.push(`${f}: có thể chứa khoá ${m.ten}`)
  }
  bo.push(...soatEmail(f, t))
}

if (bo.length) {
  console.error('DỪNG LẠI — có thứ không được nằm trong repo:\n' + bo.map((x) => '  ' + x).join('\n'))
  console.error('\nKhoá thì gỡ ra rồi THU HỒI: khoá đã vào git coi như đã lộ.')
  console.error('Email người thật thì lấy từ CSDL, đừng viết thẳng vào mã.')
  process.exit(1)
}
console.log(`Soát ${files.length} file: không thấy khoá hay email người thật nào.`)

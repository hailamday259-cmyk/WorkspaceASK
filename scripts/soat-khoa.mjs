// Soát xem có khoá API nào lọt vào repo không.
// Chạy trước khi commit: npm run soat-khoa
import { execSync } from 'node:child_process'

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

const files = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean)
const bo = []
for (const f of files) {
  if (f === 'scripts/soat-khoa.mjs') continue
  let t
  try { t = execSync(`git show :${JSON.stringify(f)}`, { encoding: 'utf8', maxBuffer: 2e7 }) }
  catch { continue }
  for (const m of MAU) if (m.re.test(t)) bo.push(`${f}: có thể chứa khoá ${m.ten}`)
}

if (bo.length) {
  console.error('DỪNG LẠI — có khoá trong repo:\n' + bo.map((x) => '  ' + x).join('\n'))
  console.error('\nGỡ khoá ra, rồi THU HỒI nó: khoá đã vào git coi như đã lộ.')
  process.exit(1)
}
console.log(`Soát ${files.length} file: không thấy khoá nào.`)

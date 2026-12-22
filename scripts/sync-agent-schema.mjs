// Sao vùng dùng chung của src/lib/agent/yDinh.ts sang Edge Function.
// Deno không nhập được từ src/, mà lược đồ phải khớp hệt hai bên.
import { readFileSync, writeFileSync } from 'node:fs'

const NGUON = 'src/lib/agent/yDinh.ts'
const DICH = 'supabase/functions/_shared/yDinh.ts'
const BD = '/* DUNG-CHUNG-BAT-DAU'
const KT = '/* DUNG-CHUNG-KET-THUC */'

const s = readFileSync(NGUON, 'utf8')
const i = s.indexOf(BD)
const j = s.indexOf(KT)
if (i < 0 || j < 0) {
  console.error(`Không thấy mốc DUNG-CHUNG trong ${NGUON}.`)
  process.exit(1)
}
const than = s.slice(s.indexOf('*/', i) + 2, j).trim()
writeFileSync(
  DICH,
  `// SINH TỰ ĐỘNG từ ${NGUON} — đừng sửa tay.\n` +
  `// Chạy lại: npm run sync:agent\n\n${than}\n`,
)
console.log(`${DICH}: ${than.split('\n').length} dòng`)
